# syntax=docker/dockerfile:1

# 1. Dependencias de Composer, sin las de desarrollo.
FROM composer:2.8 AS dependencias
WORKDIR /app
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --prefer-dist --no-scripts --no-autoloader --ignore-platform-reqs
COPY . .
RUN composer dump-autoload --no-dev --optimize --no-scripts

# 2. Imagen final: PHP 8.4 con Apache sirviendo public/.
FROM php:8.4-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends libpq-dev \
    && docker-php-ext-install pdo_pgsql opcache \
    && rm -rf /var/lib/apt/lists/* \
    && a2enmod rewrite headers

COPY docker/apache.conf /etc/apache2/sites-available/000-default.conf
COPY docker/php.ini /usr/local/etc/php/conf.d/zz-placasegura.ini

WORKDIR /var/www/html
COPY --from=dependencias /app ./

RUN mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
    && php artisan package:discover --ansi \
    && chown -R www-data:www-data storage bootstrap/cache

COPY docker/entrypoint.sh /usr/local/bin/placasegura-entrypoint
# Quita los CRLF por si el archivo llega con finales de línea de Windows.
RUN sed -i 's/\r$//' /usr/local/bin/placasegura-entrypoint && chmod +x /usr/local/bin/placasegura-entrypoint

EXPOSE 80
HEALTHCHECK --interval=10s --timeout=3s --start-period=40s --retries=6 \
    CMD curl -fsS http://localhost/up > /dev/null || exit 1

ENTRYPOINT ["placasegura-entrypoint"]
CMD ["apache2-foreground"]
