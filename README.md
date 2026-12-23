# Leave Planner: Frontend (Angular)

[![CI](https://github.com/Krit-coder/leave-planner/actions/workflows/ci.yml/badge.svg)](https://github.com/Krit-coder/leave-planner/actions/workflows/ci.yml)

One shared calendar that answers a question every team has: **who is off, and how many of us are available?**

Leave approval stays in the company's own HR tool. This app is the shared team view, so anyone can check availability before planning leave or a release.

![Demo: see who is off, drag across days to add leave, and get a warning when few people are left](docs/demo.gif)

The [backend](https://github.com/Krit-coder/leave-planner-backend) is a Spring Boot REST API.

---

## Features

- **Today:** who is in, on a half day or off, plus the busiest days of the next four weeks
- **Calendar:** the whole team in one month, with each leave drawn as one strip across the days
- **Daily count:** how many people are off, filtered by role, location or sub-team; busy days are highlighted
- **Day panel:** click a date to see who is off, who is in, and the split by sub-team
- **Year totals:** planned, unplanned and half days per person
- **Fast entry:** drag across days, or use Add leave, and save a whole leave with one click
- **Clash warning:** says who is already away when half of the sub-team or more would be missing
- **Light and dark mode:** follows the computer's setting until you choose one
- **Access:** users edit their own row, managers edit everyone's, and guests can only look

---

## Tech stack

- Angular 22: signals, standalone components, no zone.js
- TypeScript 6, RxJS, SCSS
- Vitest for unit and component tests, run by GitHub Actions on every push

---

## Local setup

You need a Node.js version that Angular 22 supports, and the [backend](https://github.com/Krit-coder/leave-planner-backend) running on port 8080.

```bash
git clone https://github.com/Krit-coder/leave-planner.git
cd leave-planner
npm install
npm start        # http://localhost:4200/leave-planner/
npm test
```

| Demo login | Password | Can edit |
|---|---|---|
| manager@demo.com | Demo@123 | Everyone |
| user@demo.com | Demo@123 | Only their own row |

All people in the demo data are made up.

---

## Where to look in the code

| File | What it does |
|---|---|
| `src/app/utils/availability.ts` | Counts who is off and decides when a day is busy |
| `src/app/utils/leave-ranges.ts` | Joins single days into one leave, across weekends and holidays |
| `src/app/utils/clashes.ts` | Finds the days when a leave leaves too few people |
| `src/app/components/leave-planner/` | The calendar |
| `src/styles.scss` | All colors, for light and dark mode |
| `src/app/auth/auth.interceptor.ts` | Adds the token, and returns to login when the session ends |

---

## Next steps

- Redeploy

---

This project is for learning and demonstration purposes.
