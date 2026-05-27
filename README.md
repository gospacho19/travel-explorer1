# Travel Explorer
## Requirements

- Node.js 18 or newer (`node -v`)
- An OpenWeatherMap account
- An Unsplash developer account 

## Setup

```bash
# 1. Install
npm install

# 2. Copy the env template
cp .env.example .env

# 3. Get the two API keys (instructions below) and paste them into .env

# 4. Run
npm run dev
```

Open <http://localhost:3000>.

## Getting the API keys

### OpenWeatherMap (weather data)
1. Sign up at <https://home.openweathermap.org/users/sign_up>
3. Open <https://home.openweathermap.org/api_keys>
4. Copy the key
5. Paste into `.env` as `OPENWEATHER_API_KEY=...`

### Unsplash (destination photos)
1. Sign up at <https://unsplash.com/join>
2. Go to <https://unsplash.com/developers>
4. On the app page, copy the **Access Key** (NOT the Secret Key)
5. Paste into `.env` as `UNSPLASH_ACCESS_KEY=...`


### Session secret

Any long random string works. 
Paste into `.env` as `SESSION_SECRET=...`.
