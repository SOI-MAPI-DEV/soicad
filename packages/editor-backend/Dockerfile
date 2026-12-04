# SOICAD editor backend — Cloud Run image.
# Note: the ODA File Converter must be installed into the image for /api/convert
# to work. It is not redistributable here; add the installer in a later stage and
# set ODA_CONVERTER_PATH. Without it, /api/convert returns 503 and /api/agent
# still works.
FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV PORT=8080
EXPOSE 8080

CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT}"]
