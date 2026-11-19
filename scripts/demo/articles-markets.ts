/** Sample articles: Markets & Technical Analysis, and Research & Findings. */
import { a, b, callout, chart, code, em, fn, h, ol, p, pull, table, ul, type DemoArticle } from "./helpers";

export const MARKETS_ARTICLES: DemoArticle[] = [
  {
    title: "Reading the weekly close: a method for not overtrading",
    excerpt: "Most of my bad trades began on the fifteen-minute chart, so I moved my decisions to one chart, once a week, and it fixed more than any indicator ever did.",
    category: "markets",
    cover: "candles",
    layout: "feature",
    featured: true,
    daysAgo: 2,
    tags: ["bitcoin", "process", "risk"],
    body: ({ fig, gallery }) => [
      p(
        "For a long stretch I traded in a way that felt like work and produced very little. I watched every candle, reacted to every wick and finished most weeks with more opinions than positions. My journal from that period is full of entries that begin with ",
        em("saw a breakdown on the 15m"),
        " and end with a small loss and a vague promise to be more patient. The fix, when it finally came, was not a better indicator. It was a slower clock.",
      ),
      h(2, "Why I use the weekly close"),
      p(
        "A weekly candle compresses thousands of decisions into a single shape. Most of the intraday noise, the liquidation cascades and headline spikes that feel enormous at the time, has washed out by the end of the week. What is left is a record of ",
        em("where people were willing to hold risk over a weekend"),
        ", which I find far more honest than where they were willing to trade for ten minutes on a Tuesday afternoon.",
        fn("Crypto trades every day, so by “weekly close” I mean the candle that closes at 00:00 UTC on Monday. For equities I use Friday’s close."),
      ),
      p(
        "It also changes what I am looking at. On a five-minute chart I am reading people, and mostly reading their nerves. On a weekly chart I am reading positioning, and positioning changes slowly enough for me to think about it properly, with a cup of tea and without a stop-loss creeping towards me.",
      ),
      fig("trend", "A noisy series and its forty-period average. Most of what I used to react to lives in the gap between the two lines.", "wide"),
      h(2, "The ritual"),
      p(
        "Every Sunday evening, after the close, I sit down with one chart and a paper notebook. The whole thing takes about twenty minutes, and I do it in the same order every time so that it becomes boring. Boring is the point.",
      ),
      ol(
        "Open the weekly chart and nothing lower. No order book, no funding rates, no feeds.",
        "Mark the prior week’s high, low and close, and note where this week closed relative to that range.",
        "Write one sentence about what changed and one sentence about what did not.",
        "Ask whether the thesis I wrote down last week is still intact. If it is, I do nothing.",
        "If it is not, I write down the exact level that would make me act, and I set an alert there rather than watching for it.",
      ),
      p(
        "The last step matters more than it looks. An alert at a level I chose calmly on Sunday is a decision made by a better version of me. Watching the screen until the price gets there invites the worse version to improvise.",
      ),
      callout(
        "trade",
        p(
          b("Example plan. "),
          "Long above the prior weekly high on a closing basis. Invalidation is a weekly close back inside the old range. Size so that invalidation costs no more than 1% of the account. This shows the format I use, not a recommendation.",
        ),
      ),
      h(3, "What I write down"),
      p(
        "The notebook entry is short: the date, the instrument, where it closed, my one-line read, the level that would change my mind and what I will do if it is hit. Over a year that comes to fifty-odd entries per market, which is few enough to reread in an afternoon. Rereading them is where most of the learning happens. I can see which reads were lucky, which were right for the wrong reasons and which I abandoned too early.",
      ),
      gallery(
        ["cone", "histogram", "funding"],
        "Three things I glance at after the close: the range of outcomes I am prepared for, how unusual the move was, and how crowded positioning looks.",
        3,
      ),
      h(2, "What it does to risk"),
      p(
        "Fewer decisions means fewer chances to make a bad one. That sounds trite, but the arithmetic is real. If I make forty discretionary decisions a week and a small fraction of them are impulsive, the impulsive ones end up dominating my results. If I make two, there is very little room for impulse to hide.",
      ),
      p(
        "A wider timeframe also forces wider invalidation levels, and wider invalidation forces a smaller position. I used to treat that as a cost. I now think it is the most reliable way I have found to stay solvent, because it removes the temptation to use a tight stop as an excuse for a large position.",
      ),
      chart({
        kind: "line",
        title: "Illustrative weekly closes against a 20-week average",
        data: "Week,Close,20-week average\nW1,61200,58800\nW2,63950,59400\nW3,62100,59900\nW4,66800,60800\nW5,68400,61700\nW6,64900,62300\nW7,67300,63000\nW8,70100,63900\nW9,69200,64600\nW10,72800,65500\nW11,71400,66200\nW12,74900,67100",
        yLabel: "USD",
        caption: "Made-up numbers to show the chart block. Not real prices.",
      }),
      p(
        "The chart above is the picture I keep in my head. The closes wander around the average, and most weeks nothing about the structure changes at all. The weeks that matter are the few where a close lands somewhere new and stays there.",
      ),
      pull("The edge is rarely in the entry. It is in the trades I never take."),
      h(2, "What it costs"),
      p(
        "This method is not free. I miss the fast moves, and in a strong trend I enter later than someone watching the four-hour chart. Some weeks the close lands right on my level and I have to sit with the ambiguity for seven days. There is also a particular kind of frustration in watching a market do exactly what I expected on a Wednesday while my own rules tell me to wait until Sunday.",
      ),
      p(
        "I have accepted those costs because the alternative cost me more. Looking back over two years of notes, the trades that came out of the weekly ritual were fewer, smaller and, on balance, better. The trades I took between rituals, on impulse, account for almost all of my drawdowns.",
      ),
      h(2, "A short checklist"),
      ul(
        "Did the weekly close change the structure, or only the mood?",
        "Is my position sized for the weekly invalidation, not a convenient intraday one?",
        "Have I written down the level that would change my mind?",
        "Am I about to trade because I am bored?",
      ),
      p(
        "None of this is advice. It is a method that has kept me out of trouble more often than it has made me money, which, over a long enough stretch, I have come to think is the same thing. I wrote separately about ",
        a("how I size the positions that come out of it", "/tag/risk"),
        ".",
      ),
    ],
  },
  {
    title: "Why I size positions by volatility",
    excerpt: "I stopped sizing positions by how confident I felt and started sizing them by how far the market normally moves, and my worst weeks became noticeably less bad.",
    category: "markets",
    cover: "cone",
    layout: "standard",
    daysAgo: 33,
    tags: ["risk", "process"],
    body: ({ fig }) => [
      p(
        "For years I sized positions by how confident I felt. Strong conviction meant a big position and mild interest meant a small one. The trouble is that my confidence has almost no relationship with how much a market is about to move, and the size of the move is what decides how much I lose when I am wrong.",
      ),
      h(2, "The rule"),
      p(
        "Now I start from the risk I am willing to take, usually ",
        b("0.5% to 1% of the account"),
        " per idea, and work backwards. The question is no longer how much I like a trade. It is how far this thing normally moves, and how much of it I can hold if it moves against me by that much.",
      ),
      ol(
        "Measure recent volatility. I use the average true range over the last twenty periods on the timeframe I am trading.",
        "Put the invalidation level a sensible multiple of that range, usually one and a half to two times, beyond the point where the idea is clearly wrong.",
        "Divide the money I am prepared to lose by the distance to invalidation. That is the position size.",
      ),
      p(
        "A quiet market gets a larger position and a wild one gets a smaller position, for the same amount of risk. Bitcoin in a calm month and Bitcoin in a liquidation week are, for sizing purposes, two different assets.",
      ),
      fig("histogram", "Daily returns pile up near zero, but the tails are fatter than a bell curve suggests. Sizing by volatility is how I try to respect them.", "center"),
      h(2, "What it fixed"),
      p(
        "The first change was emotional. Once every position risks roughly the same amount, no single trade can ruin a month, and I stopped staring at the ones going against me. The second change showed up in my records: losses became more uniform, which made it much easier to see whether the ideas themselves were any good.",
      ),
      callout(
        "warning",
        p("Volatility is measured from the past. It can jump without warning, so I treat the number as a starting point for caution, not a guarantee."),
      ),
      p(
        "This is how I think about it, not advice. The point is less the exact formula than the habit of deciding the risk before deciding the size, and writing both down before the trade, when I am still calm.",
      ),
    ],
  },
  {
    title: "The four-year cycle is a story we tell ourselves",
    excerpt: "I still look at the Bitcoin halving cycle, but I treat it as a record of what other people expect rather than a schedule the market owes me.",
    category: "markets",
    cover: "cycles",
    layout: "standard",
    daysAgo: 71,
    tags: ["bitcoin", "uncertainty"],
    body: ({ fig }) => [
      p(
        "Every conversation I have about Bitcoin eventually reaches the four-year cycle: halving, slow grind, mania, long winter, repeat. It is a tidy story, and I notice that I want it to be true, which is exactly why I hold it loosely.",
      ),
      p(
        "The sample is tiny. There have only been a handful of halvings, and each happened in a different world, with different buyers, different leverage and different interest rates. Four data points can be made to fit almost any shape.",
      ),
      fig("phases", "Give me thirty circles and I will find a cycle in them. That is a fact about me, not about the circles.", "center"),
      p(
        "I still pay attention to it. Stories shape behaviour, and enough people acting on the same calendar can make a pattern partly self-fulfilling. But I treat it as information about what others expect, not a timetable. If the cycle fails this time, I want to have been curious about it rather than committed to it.",
      ),
      p(em("This is how I think about it, not advice.")),
    ],
  },
];

export const RESEARCH_ARTICLES: DemoArticle[] = [
  {
    title: "A small backtest of moving-average crossovers, with honest caveats",
    excerpt: "I tested the oldest trend rule there is on daily Bitcoin data, and the most useful thing I learned was how many ways the result could be fooling me.",
    category: "research",
    cover: "trend",
    layout: "standard",
    daysAgo: 21,
    tags: ["backtesting", "bitcoin", "process"],
    body: ({ fig }) => [
      p(
        "Every few months someone sends me a chart showing that a simple moving-average crossover would have avoided the worst of a crash. I have always half-believed it and never checked it properly. So I spent a few evenings checking it, and this is the write-up, including the parts that make the result less exciting.",
      ),
      h(2, "What I tested"),
      p(
        "The rule is the oldest one in the book: hold when the fifty-day average is above the two-hundred-day average, and stay in cash when it is not. I compared it with simply holding. I also tried two faster pairs, because the first question anyone should ask is whether the parameters were cherry-picked.",
      ),
      ul(
        [b("Data: "), "daily closes from one large exchange, roughly eight years."],
        [b("Execution: "), "signals on the close, filled at the next day’s open."],
        [b("Costs: "), "0.1% per side, plus a rough allowance for slippage."],
        [b("Constraints: "), "no leverage, no shorting, no position sizing tricks."],
      ),
      p(
        "Before running anything I wrote down what would make me drop the idea: if the crossover did not reduce the worst drawdown by at least a quarter compared with holding, I would stop there. Writing that sentence first turned out to be the most valuable part of the exercise.",
      ),
      h(2, "What came out"),
      table(
        ["Rule", "Trades", "Time in market", "Worst drawdown", "Return vs holding"],
        ["50/200 crossover", "11", "58%", "−41%", "Lower"],
        ["20/100 crossover", "27", "61%", "−38%", "Similar"],
        ["10/50 crossover", "64", "55%", "−45%", "Lower"],
        ["Buy and hold", "1", "100%", "−77%", "—"],
      ),
      p(
        "The headline is that none of the crossovers clearly beat holding on return, but all of them cut the worst drawdown roughly in half.",
        fn("The figures in this sample article are rounded and illustrative. They show the shape of the result, not numbers to rely on."),
        " That is the result I expected, and it is also the result that makes me most suspicious, because it is the result I wanted.",
      ),
      p(
        "Two details in the table deserve more attention than the headline. The fastest pair traded six times as often as the slowest one and did worse on every measure, because each extra trade paid costs and most of them were whipsaws in sideways markets. And all three rules spent roughly forty per cent of the period in cash. Being out of the market for that long is easy in a spreadsheet and very hard in real life, especially when the market rallies without you.",
      ),
      h(3, "Why I care about drawdown more than return"),
      p(
        "A strategy that loses three-quarters of its value needs to quadruple just to get back to where it started. More importantly for me, I know I would not hold through a fall that deep; I would abandon the plan somewhere in the middle, probably near the bottom. A rule that halves the worst fall is a rule I might actually follow, and a rule I follow beats a better rule I abandon.",
      ),
      chart({
        kind: "bar",
        title: "Worst drawdown by rule (illustrative)",
        data: "Rule,Worst drawdown %\n50/200,41\n20/100,38\n10/50,45\nHold,77",
        yLabel: "%",
        caption: "Rounded, illustrative numbers from the table above.",
      }),
      fig("histogram", "The distribution of daily returns in my sample. Nearly all of the damage lives in the blue tails, which is where a slow filter earns its keep.", "wide"),
      h(2, "The caveats, honestly"),
      ol(
        [b("Eight years is one regime, maybe two. "), "Most of the return in the sample came from a few explosive runs. Miss one of them by a week and the comparison flips."],
        [b("I did not choose the parameters blind. "), "I knew roughly what these averages looked like on this chart before I tested them, and that knowledge leaks into every choice."],
        [b("Costs are guesses. "), "Fees are easy to model; slippage in a fast market is not. My allowance is probably too kind on exactly the days that mattered most."],
        [b("Drawdown depends on the path. "), "A rule that sidesteps one crash can sit through the next one in full, depending on how quickly it unfolds."],
        [b("Survivorship. "), "I tested the asset that is still here. The same rule applied to coins that went to zero would tell a different story."],
      ),
      pull("A backtest is a story about the past, told by someone who already knows the ending."),
      fig("cone", "Even a rule with a real edge leaves a wide fan of outcomes. The backtest shows me one line through it.", "center"),
      h(2, "What I actually take from it"),
      p(
        "I do not trade this rule. What I take from it is narrower: on slow timeframes, trend filters tend to shrink the worst periods at the cost of some return, and that trade-off is worth knowing about when I decide how much risk to carry in a falling market.",
      ),
      p(
        "The idea passed my own test, so it survives, but as a hypothesis rather than a strategy. The next step is to run the same rules on data I have not looked at, which means other markets and an earlier period, and to see whether the drawdown reduction holds without my fingerprints on it.",
      ),
      p(
        "I also want to be honest about the tools. I did all of this in a spreadsheet and a short script, and I checked the signals by hand for one year of data to make sure the dates lined up. That check found two off-by-one errors that flattered the results. Neither was dramatic, but both pointed in the direction I was hoping for, which is the kind of mistake I am most likely to miss.",
      ),
      h(3, "If you want to repeat it"),
      ul(
        "Write down the rule and the pass or fail criteria before you look at any results.",
        "Test at least three parameter sets and report all of them, not just the best.",
        "Add costs first, not last.",
        "Split the data and check the second half separately.",
      ),
      p(
        "This is a record of a small experiment, not advice. I will write up the out-of-sample check when I have done it properly; it will appear under ",
        a("backtesting", "/tag/backtesting"),
        ". If you spot a mistake in the method, I would genuinely like to hear about it.",
      ),
    ],
  },
  {
    title: "What order books show, and what they hide",
    excerpt: "Depth charts look like information, but I have learned to treat most of what they show as an offer rather than a promise.",
    category: "research",
    cover: "depth",
    layout: "standard",
    daysAgo: 57,
    tags: ["bitcoin", "risk"],
    body: ({ fig }) => [
      p(
        "When I started trading I treated the order book as the truth. A wall of bids meant support; a thin ask side meant the price could fly. It took me an embarrassingly long time to accept that visible liquidity is an offer, not a promise. Large resting orders can be pulled in milliseconds, and frequently are.",
      ),
      fig("dots", "Resting orders look solid from a distance. Up close, I have learned to ask how many of them are still there when the price arrives.", "right"),
      h(2, "Three things I measure"),
      p("These days I look at a handful of numbers rather than the shape of the book, and I write down the caveat next to each one."),
      table(
        ["Measure", "Why it matters", "Caveat"],
        ["Spread", "The cost of trading immediately", "Widens sharply in stress"],
        ["Depth within 1%", "How much size the market can absorb", "Easy to spoof"],
        ["Trade-through rate", "Real aggression, not intentions", "Needs tick data"],
      ),
      p(
        "The third measure is the one I trust most, because it records what people did rather than what they displayed. When market orders keep eating through levels that looked solid, the displayed depth was mostly theatre.",
      ),
      h(2, "What the book hides"),
      ul(
        "Orders resting on other venues, which can arrive in seconds.",
        "Iceberg orders that show a fraction of their real size.",
        "The intentions of anyone not yet in the book at all.",
      ),
      p(
        "None of this makes the order book useless. It makes it one input among several, and a weak one during fast markets, which are exactly the moments when I most want it to be strong.",
      ),
      h(3, "How I use it in practice"),
      p(
        "I mostly use the book to decide how to enter, not whether to enter. If the spread is wide and the depth is thin, I split an order into smaller pieces or wait for a quieter hour. The decision to trade comes from somewhere slower, usually the weekly chart, and the book only tells me how expensive it will be to act on it today.",
      ),
      p(
        "I am working on a longer study with public tick data. In the meantime, the live chart below is useful for context; it only loads if you ask for it.",
      ),
      { type: "embed", attrs: { provider: "tradingview", embedId: "BINANCE:BTCUSDT", interval: "D", caption: "Live Bitcoin chart, loaded only when you ask for it." } },
      p(em("This is how I read the data, not advice.")),
    ],
  },
  {
    title: "Funding rates as a sentiment gauge",
    excerpt: "I read perpetual funding rates as a rough measure of how crowded one side of the market is, and I trust them most at the extremes.",
    category: "research",
    cover: "flow",
    layout: "standard",
    daysAgo: 104,
    tags: ["bitcoin", "risk"],
    body: ({ fig }) => [
      p(
        "Perpetual futures pay a small fee between longs and shorts every few hours, called funding. When longs are paying shorts, more people want to be long with leverage than short. I find that a more honest sentiment gauge than surveys, because people are paying for their opinion.",
      ),
      fig("funding", "Funding drifts above zero most of the time. The bars I care about are the rare stretches that push far beyond the usual band.", "center"),
      p(
        "Most of the time the number tells me very little. Mildly positive funding is the market’s resting state. What interests me are extremes: when funding stays very high for days, positioning is crowded, and crowded positions tend to unwind quickly.",
      ),
      p(
        "I log the eight-hour rate in a spreadsheet with ",
        code("=AVERAGE"),
        " over the last week, and only pay attention when it sits well outside its usual range. Even then it tells me about risk, not direction: crowded trades can stay crowded for longer than seems reasonable.",
      ),
      p(em("This is how I use the data, not advice.")),
    ],
  },
];
