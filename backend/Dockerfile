FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTHECODE=1 \
    BYTHONUNBUFFERED=1

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY app ./app

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "8000"]