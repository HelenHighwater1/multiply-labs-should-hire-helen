# Hello, Multiply Labs Team!

Earlier today, I applied for the SWE Planning role - I am really interested in this role and your company's mission, so I wanted to supplement my applicaation with a quick demo for you.  This is a super basic plan-validating demo - I wrote the main validation logic in python, and then vibe coded a front end to get it up quickly.  I know its an oversimplification of the role, but my goal is to show you that I am high agency, can build quickly, can actually code but also can use AI efficiently and effectively.  

## Why I think Multiply Labs is cool: 

Well, you combine biotech, robotics, and software development.  That is a really awesome, fun, challenging space to work in. If I got this job, I know I would be engageed in my work every day, which is a big part of what I want in my next job. 

Also, your mission is amazing.  As someone who has lost close family to really terrible diseases, I can't tell you how much it would mean to me to be able to accellerate therapies and treatments that might save others from the same pain. 

Finally, I did some digging and it sounds like you have a great culture - not to mention the employees page of your linkedin actually seems diverse and not just a bunch of white, bearded guys in plaid.  (said a little with love, cause my husband is one of those guys, but like - you all are a breath of fresh air lol)


## What this does

Checks a robot schedule for timing errors and resource collisions:

- a step starts before the step it runs `after` has finished
- a step starts more than `max_gap` minutes after that step finished
- two steps use the same resource at the same time

## Run locally

Requires Python 3 and the [Vercel CLI](https://vercel.com/docs/cli) (`npm i -g vercel`).

```bash
python3 -m venv .venv          # one-time setup
source .venv/bin/activate
pip install -r requirements.txt
vercel dev
```

Then open the URL it prints (usually http://localhost:3000).

## Deploy

```bash
vercel deploy --prod
```

## How it's organized

- `app.py` — the Flask API (`POST /api/validate`) and the plan validation logic
- `public/index.html` — page structure and all the styling
- `public/app.jsx` — the React front end: example plans, timeline charts, and a "try your own" editor

## API

`POST /api/validate`

```json
{
  "steps": [
    { "name": "thaw", "resource": "arm_1", "start": 0, "end": 30 },
    { "name": "activate", "resource": "arm_2", "start": 30, "end": 90, "after": "thaw", "max_gap": 15 }
  ]
}
```

For simplification, timing is in whole minutes / no floats, no seconds, and each step must start at 0 or later and before it ends. `after` and `max_gap` are optional.

Returns `{"errors": [...]}`, an empty list when the plan is valid, or status 400 with `{"error": "..."}` when the input is malformed, such as an `after` that names no step.
