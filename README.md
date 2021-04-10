# Escape-Room Game

## Setup
- `cp .env.example .env`

## Run
- `docker-compose up -d`

## Stop
- `docker-compose stop`

## Endpoints
- [http://localhost/game](http://localhost/game) game engine
- [http://localhost](http://localhost) site
- [http://localhost/admin/](http://localhost/admin/) Admin panel `admin@escape.de:password`. Use it to create access_codes
- [http://localhost/api/docs](http://localhost/api/docs) API Documentation
- [http://localhost:1080](http://localhost:1080) Mailcatcher

## Game configs
Game configs are stored in json format in `game_configs` folder.
Site dynamically reads them.

## Payments
- use `4242 4242 4242 4242` as a testing working credit card

## Deploy
- update or create `.env` file manually if needed
- go to `/srv/escape`
- run `./bin/deploy.sh`

## Deploy Sandbox
- update or create `.env` file manually if needed
- go to `/srv/escape`
- run `./bin/deploy.sandbox.sh`
