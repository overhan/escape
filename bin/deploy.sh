#!/bin/bash

docker-compose -f docker-compose.prod.yml stop
git pull
docker-compose -f docker-compose.prod.yml run --rm site bundle install
docker-compose -f docker-compose.prod.yml run --rm site bundle exec rails assets:precompile
docker-compose -f docker-compose.prod.yml run --rm site bundle exec rails db:create
docker-compose -f docker-compose.prod.yml run --rm site bundle exec rails db:migrate
docker-compose -f docker-compose.prod.yml run --rm site bundle exec rails db:seed
docker-compose -f docker-compose.prod.yml up -d
