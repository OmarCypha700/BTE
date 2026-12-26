FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY backend/requirements/ requirements/
RUN pip install --no-cache-dir -r requirements/prod.txt -c requirements/constraints.txt
COPY backend/ .
COPY --chmod=755 infra/docker/jobs.sh /usr/local/bin/jobs.sh
# Volumes mounted here inherit this ownership.
RUN useradd --system app && mkdir -p media staticfiles && chown app media staticfiles
USER app
EXPOSE 8000
CMD ["gunicorn", "config.wsgi:application"]
