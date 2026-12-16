FROM python:3.12-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY scraper ./scraper

RUN useradd --uid 10001 --no-create-home scraper
USER scraper
ENV PYTHONUNBUFFERED=1
CMD ["python", "-m", "scraper", "serve"]
