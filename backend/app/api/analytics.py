#master acc bi
from datetime import date, datetime
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.models import get_db, User, Transaction, Shift,Location
from app.api.auth import require_master

router = APIRouter(prefix = "/api/analytics", tags=["Master BI"])

@router.get("/dashboard")
def get_dashboard(
    start_date: date | None = None,
    end_date: date | None = None,
    location_id: int | None = None,
    master: User = Depends(require_master),
    db: Session = Depends(get_db)
): 
    today = date.today()
    s_date = start_date or today
    e_date = end_date or today
    
    dt_start = datetime.combine(s_date, datetime.min.time())
    dt_end = datetime.combine(e_date, datetime.max.time())
    
    #Услуги, оплаты
    base_filter = [
        Transaction.created_at >= dt_start,
        Transaction.created_at <= dt_end,
    ]
    if location_id:
        base_filter.append(Transaction.location_id == location_id)
        
    res = db.query(
        func.sum(Transaction.total_amount).label("gross_revenue"),
        func.sum(Transaction.is_refund).label("refunds"),
        func.count(Transaction.id).label("deals"),
        func.sum(Transaction.players_count).label("players"),
        func.sum(Transaction.rev_aw).label("aw"),
        func.sum(Transaction.rev_lounge).label("lounge"),
        func.sum(Transaction.rev_single).label("single"),
        func.sum(Transaction.rev_ps5).label("ps5"),
        func.sum(Transaction.rev_autosim).label("autosim"),
        func.sum(Transaction.pay_card).label("card"),
        func.sum(Transaction.pay_qr).label("qr"),
        func.sum(Transaction.pay_cash).label("cash"),
        func.sum(Transaction.pay_lifepay).label("lifepay"),
        func.sum(Transaction.pay_np).label("np"),
    ).filter(*base_filter).first()
    
    gross_revenue = float(res.gross_revenue or 0)
    refunds = float(res.refunds or 0)
    net_revenue = gross_revenue - refunds
    deals = int(res.deals or 0)
    players = int(res.players or 0)
    
    #динамика выручки по дням для графика
    daily_rows = (
        db.query(
            func.date(Transaction.created_at).label("day"),
            func.sum(Transaction.total_amount - Transaction.is_refund).label("revenue"),
            func.sum(Transaction.players_count).label("guests"),
            func.count(Transaction.id).label("deals"),
        )
        .filter(*base_filter)
        .group_by(func.date(Transaction.created_at))
        .order_by(func.date(Transaction.created_at))
        .all()
    )
    
    daily_trend = [
        {
            "date": str(row.day),
            "revenue": float(row.revenue or 0),
            "guests": int(row.guests or 0),
            "deals": int(row.deals or 0),
        }
        for row in daily_rows
    ]
    
    #статистика админов
    op_rows = (
        db.query(
            User.id.label("operator_id"),
            User.full_name.label("operator_name"),
            func.count(Transaction.id).label("deals"),
            func.sum(Transaction.players_count).label("guests"),
            func.sum(Transaction.total_amount - Transaction.is_refund).label("revenue"),       
        )
        .join(Transaction, Transaction.operator_id == User.id)
        .filter(*base_filter)
        .group_by(User.id, User.full_name)
        .order_by(func.sum(Transaction.total_amount - Transaction.is_refund).desc())
        .all()
    )
    
    operators = []
    for row in op_rows:
        op_rev = float(row.revenue or 0)
        op_deals = int(row.deals or 0)
        operators.append({
            "operator_id": row.operator_id,
            "operator_name": row.operator_name,
            "deals_count": op_deals,
            "guests_count": int(row.guests or 0),
            "net_revenue": op_rev,
            "avg_check": round(op_rev / op_deals, 2) if op_deals else 0,
        })
        
        #контроль смен и кассы
        shift_filter = [
            Shift.opened_at >= dt_start,
            Shift.opened_at <= dt_end,
        ]
        if location_id:
            shift_filter.append(Shift.location_id == location_id)
            
        shifts_list = (
            db.query(Shift)
            .filter(*shift_filter)
            .order_by(Shift.id.desc())
            .all()
        )
        
        shifts_report = []
        for s in shifts_list:
            cash_in = db.query(func.sum(Transaction.pay_cash)).filter(
                Transaction.shift_id == s.id
            ).scalar() or 0
            
            start_c = float(s.start_cash or 0)
            cash_sales = float(cash_in)
            taken = float(s.cash_taken or 0)
            expected_end = start_c + cash_sales - taken
            actual_end = float(s.end_cash) if s.end_cash is not None else None
            diff = round(actual_end - expected_end, 2) if actual_end is not None else None
            
            shifts_report.append({
                "shift_id": s.id,
                "location_name": s.location.name if s.location else f"#{s.location_id}",
                "operator_name": s.operator.full_name if s.operator else f"#{s.operator_id}",
                "opened_at": s.opened_at,
                "closed_at": s.closed_at,
                "is_closed": s.is_closed,
                "start_cash": start_c,
                "cash_sales": cash_sales,
                "cash_taken": taken,
                "expected_cash": round(expected_end, 2),
                "end_cash": actual_end,
                "cash_diff": diff,
            })
    
    return{
        "period": {"from": s_date, "to": e_date},
        "kpi": {
            "gross_revenue": gross_revenue,
            "refunds": refunds,
            "net_revenue": net_revenue,
            "deals_count": deals,
            "players_count": players,
            "avg_check_deal": round(net_revenue / deals, 2) if deals else 0,
            "avg_check_guest": round(net_revenue / players, 2) if players else 0,
        },
        "services": {
            "aw": float(res.aw or 0),
            "lounge": float(res.lounge or 0),
            "single": float(res.single or 0),
            "ps5": float(res.ps5 or 0),
            "autosim": float(res.autosim or 0),
            },
        "payments": {
            "card": float(res.card or 0),
            "qr": float(res.qr or 0),
            "cash": float(res.cash or 0),
            "lifepay": float(res.lifepay or 0),
            "np": float(res.np or 0),
        },
        "daily_trend": daily_trend,
        "operators": operators,
        "shifts": shifts_report, 
    }
            