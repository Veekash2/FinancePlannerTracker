# Personal Finance Tracker

**[Open the live site](https://veekash2.github.io/FinancePlannerTracker/)**

Track income, expenses, monthly budgets, savings goals and estimated tax, grouped by month and quarter.

## Where the data is saved

Every change is saved as a commit to `finance-data.json` in a separate **private** GitHub repo. This repo is public and never holds financial data. The app refuses to save to a public repo.

To connect a browser, open the site, click **Save to GitHub** and follow the steps. You need an access key for the private repo with "Contents: Read and write". Each browser also keeps a copy so the site works offline and can catch up later.

## Run it on your computer

```sh
npm install
npm run dev
```

`npm test` runs the tests, and `npm run build` makes the production build. Every push to `main` deploys the live site.
