# State-ment of Fact

A daily trivia drive across the 50 states. **Play: https://michigan-dev.github.io/statement-of-fact/**

Each day everyone gets the same 10 questions. Each names one or more states and offers four claims; only one is true of those states and no others.

- Questions 1-5: standard. 6-8: harder. 9-10: very difficult history.
- 25 seconds each. A right answer earns 200 miles plus up to 100 for speed.
- Each day has a start and goal city (`routes.js`). A perfect 3,000 miles reaches the goal, and the end screen maps how far you got.

## Adding questions

Edit `questions.js`. Each entry is `[states, true claim, [three decoys], fact]`, under `easy`, `medium` or `hard`. The bank holds 120 questions: 12 days before any repeat. Keep 5 easy, 3 medium and 2 hard per extra day. Changing the bank reshuffles the schedule, including the current day.

## Run locally

`python3 -m http.server` and open the address it prints. There is no build step.

State outlines come from [us-atlas](https://github.com/topojson/us-atlas) (ISC licence, US Census Bureau data).
