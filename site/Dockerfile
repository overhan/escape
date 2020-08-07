FROM ruby:2.7.1-alpine

RUN mkdir -p /usr/src/site
WORKDIR /usr/src/site

RUN apk add --update --upgrade gcc less postgresql-dev libsass \
    git build-base xz-dev libc6-compat nodejs \
    postgresql-client linux-headers tzdata && \
    rm -rf /var/cache/apk/*

EXPOSE 3000
