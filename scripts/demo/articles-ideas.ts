/** Sample articles: Philosophy, and Perspectives. */
import { a, b, callout, em, h, ol, p, pull, quote, ul, type DemoArticle } from "./helpers";

export const PHILOSOPHY_ARTICLES: DemoArticle[] = [
  {
    title: "On being wrong slowly",
    excerpt: "I have come to think the rarer skill is not conviction but noticing, early and without drama, that I was mistaken.",
    category: "philosophy",
    cover: "rings",
    layout: "essay",
    daysAgo: 6,
    tags: ["uncertainty", "stoicism", "risk"],
    body: ({ fig }) => [
      p(
        "Every serious practice I know eventually becomes a practice of being wrong well. The scientist designs the experiment that could embarrass her. The trader writes down the price at which he will admit the idea failed. The essayist keeps the paragraph that argues against him, and makes it stronger before answering it.",
      ),
      p(
        "What these share is a refusal to let identity attach itself to a prediction. A view is a tool; it is not a self. I find that easy to write and remarkably hard to live, because the moment I have said something out loud, part of me starts defending it for reasons that have nothing to do with whether it is true.",
      ),
      quote("It is the mark of an educated mind to be able to entertain a thought without accepting it."),
      p(
        "That line is usually attributed to Aristotle. As far as I can tell he never wrote it; it looks like a loose modern paraphrase of a more technical passage in the ",
        em("Nicomachean Ethics"),
        ". I keep it anyway, partly because it is good advice and partly as a reminder that even my favourite quotations deserve a second look.",
      ),
      h(2, "Slowness is not stubbornness"),
      p(
        "Being wrong ",
        em("slowly"),
        " sounds like a defence of stubbornness. I mean almost the opposite. I mean updating in proportion to the evidence rather than in proportion to my discomfort. Most of the time I do the reverse: I hold on too long when I am losing, because admitting it hurts, and I fold too early when I am merely uncomfortable, because the discomfort feels like information.",
      ),
      p(
        "The two errors look different but share a cause. In both, the speed of my change of mind is set by how I feel, not by what I have learned. A losing trade that is still within its plan has not told me anything new. A winning trade that has broken its plan has. My feelings get those two cases exactly backwards.",
      ),
      fig("spiral", "I think of updating as a spiral rather than a switch: each turn smaller than the last, all of them heading somewhere.", "wide"),
      h(2, "How I try to practise it"),
      p("None of this works as a mood. It only works as a set of small habits, set up before I need them."),
      ol(
        [b("Write the exit before the entry. "), "Before I commit to a view, in markets or anywhere else, I write down what would change my mind. Later, when I am attached, I do not have to decide; I only have to check."],
        [b("Give views a size. "), "I try to say “I think this is about seventy per cent likely” rather than “I think this”. A number invites revision. A flat statement invites defence."],
        [b("Separate updating from announcing. "), "I can change my mind privately on Tuesday and say so publicly on Friday. The delay protects the decision from the embarrassment."],
        [b("Keep a file of changed minds. "), "It is a plain text file with dates. Reading it reminds me that I have been confidently wrong before and survived, which makes the next time cheaper."],
        [b("Sleep on reversals. "), "If I want to flip a view completely, I wait a night. Real evidence keeps until morning; panic usually does not."],
      ),
      pull("A view is a tool. It is not a self."),
      h(2, "Two ways to get it wrong"),
      p(
        "I have failed in both directions. Once I held a position for months after the reason for owning it had gone, because I had written publicly about it and could not face writing the correction. The loss was moderate. The time I spent rationalising it was the real cost. Another time I abandoned a perfectly good idea after one sharp argument from someone more confident than me. The idea turned out to be right; I had simply confused volume with evidence.",
      ),
      p(
        "The first failure is slowness without updating. The second is updating without evidence. What I want sits between them: steady, proportionate and a little dull. In practice that means each new piece of evidence moves me a little, and only a run of it in the same direction moves me a lot. It is not glamorous, and it rarely makes a good story, which is probably a sign that it is working.",
      ),
      fig("dots", "Evidence mostly arrives as scattered dots, not lines. The pattern I see depends on how long I am willing to wait before drawing one.", "right"),
      h(2, "What the Stoics got right"),
      p(
        "I keep coming back to ",
        a("Epictetus", "https://en.wikipedia.org/wiki/Epictetus"),
        " and his distinction between what is up to me and what is not. My judgements are up to me. The outcome of a forecast is not. Being wrong about an outcome is not a moral failure; being careless with the judgement that produced it is.",
      ),
      p(
        "That distinction takes a surprising amount of pressure off. If my job is to judge carefully and revise honestly, then a wrong forecast is just data. I do not need to defend it, because my self-respect was never riding on it. I only need to notice, update and write it down.",
      ),
      p(
        "It also makes me kinder about other people’s mistakes. Someone who changes their mind in public is doing something difficult and useful. I would rather read a writer who says “I was wrong about this, and here is why” than one who has never, apparently, needed to.",
      ),
      h(2, "The discipline underneath"),
      p(
        "The longer I think about this, the clearer it is that being wrong slowly is emotional before it is intellectual. I usually know what the evidence says. The hard part is letting it move me at the right speed, no faster and no slower, while the part of me that wanted to be right protests.",
      ),
      p(
        "I have not mastered it. I have only made it slightly more routine, which, for most of the things that matter, seems to be how progress works.",
      ),
    ],
  },
  {
    title: "Stoic attention: what is up to me before nine",
    excerpt: "I borrowed a morning habit from Marcus Aurelius, and the most useful part turned out to be deciding in advance what I would not try to control.",
    category: "philosophy",
    cover: "horizon",
    layout: "standard",
    daysAgo: 38,
    tags: ["stoicism", "attention", "books"],
    body: ({ fig }) => [
      p(
        "In the second book of the ",
        a("Meditations", "https://en.wikipedia.org/wiki/Meditations"),
        ", Marcus Aurelius begins his day by reminding himself that he will meet difficult people: meddling, ungrateful, arrogant. It reads like pessimism at first. I now read it as preparation. He is deciding in advance where his attention will go when the day starts pulling at it.",
      ),
      p(
        "I have borrowed a version of that habit. Before nine o’clock, and before I open any screen with prices or messages on it, I spend ten minutes sorting the day into two lists.",
      ),
      h(2, "Two lists"),
      ul(
        [b("Up to me: "), "the work I will do, how I will respond to whatever goes wrong, what I will read, and when I will stop."],
        [b("Not up to me: "), "what the market does, what other people say about my work, and whether the plan survives contact with the day."],
      ),
      p(
        "The second list is not a list of things to ignore. It is a list of things I will notice without trying to control. That difference matters. Ignoring the market would be foolish. Trying to control it with my attention, refreshing a chart as if watching could change it, is worse.",
      ),
      fig("rings", "The ring I can actually reach is smaller than I would like, and larger than I usually act as if it is.", "center"),
      h(2, "What changed"),
      p(
        "The practical effect is that I start the day having already decided what deserves my best hours. When something from the second list intrudes, as it always does, I can recognise it as weather rather than a summons. I still check prices. I just check them after the work that is up to me, not instead of it.",
      ),
      p(
        "There is an evening half to the habit as well. Before bed I look at the first list and mark what I actually did. The point is not a score. It is to notice, over weeks, which items keep slipping, and to ask whether they were ever really up to me.",
      ),
      p(
        "I do not think the Stoics would recognise my version as theirs; it is more spreadsheet than philosophy. But the core of it has lasted nearly two thousand years for a reason. Attention is the one resource I spend whether I choose to or not, so I may as well choose.",
      ),
    ],
  },
  {
    title: "Certainty is a cost",
    excerpt: "I have started to think of certainty as something I pay for, usually with flexibility, and usually without noticing the bill.",
    category: "philosophy",
    cover: "spiral",
    layout: "essay",
    daysAgo: 79,
    tags: ["uncertainty", "risk"],
    body: ({ fig }) => [
      p(
        "Certainty feels like a possession. I think it is closer to an expense. Every time I become sure of something, I give up some of my ability to see the evidence against it, and I rarely notice what that costs until much later.",
      ),
      p(
        "In markets the bill is obvious: the trader who is certain does not set a stop. Elsewhere it is quieter. The certain manager stops asking questions; the certain writer stops rereading. Nothing dramatic happens. The world just gets slightly smaller.",
      ),
      fig("cone", "Certainty would collapse this fan into a single line. I would rather keep the fan and know roughly how wide it is.", "center"),
      p(
        "So I try to keep my certainty on a budget. A few things I hold firmly, because acting at all requires it. Everything else I hold at a price I can afford to lose, and I check the price now and then, especially when I notice I have stopped asking what would change my mind.",
      ),
    ],
  },
];

export const PERSPECTIVES_ARTICLES: DemoArticle[] = [
  {
    title: "Why I don't publish price targets",
    excerpt: "I get asked for price targets more than anything else, and I have decided not to give them, for reasons that are more about honesty than modesty.",
    category: "perspectives",
    cover: "histogram",
    layout: "essay",
    daysAgo: 11,
    tags: ["writing", "uncertainty", "risk"],
    body: ({ fig }) => [
      p(
        "The question I am asked most often is some version of “where do you think it goes?” It is a reasonable question. It is also the one I have decided, as a rule, not to answer with a number. This piece is my attempt to explain why, since a refusal without reasons is just evasion.",
      ),
      h(2, "A target is a point; the future is a fan"),
      p(
        "When I look at a chart I do not see a destination. I see a range of outcomes, some more likely than others, and a set of levels where my view would change. A price target collapses all of that into one number. It throws away the most useful part of the analysis, which is the shape of the uncertainty, and keeps the least useful part, which is a guess about where the middle is.",
      ),
      fig("candles", "I can draw a line through any chart after the fact. Before the fact, I see several lines and a few notes on which ones would surprise me.", "wide"),
      p(
        "There is also a problem of precision. Saying a market will reach a particular level by a particular month implies a kind of knowledge I simply do not have. I can sometimes say a move is more likely than not. I can rarely say how far, and almost never when. Those are three separate claims, and a target bundles them together so neatly that it is easy to forget the last two are the weakest. When a target is hit late, or overshot, or reached by a route nobody predicted, it still gets counted as a success.",
      ),
      h(2, "What targets do to the person who publishes them"),
      p(
        "I have noticed this in myself and in others: once a number is public, it starts to pull. I find myself reading new information in the light of the target, looking for reasons it is still on track. The target becomes a position, even if I never trade it, and I defend it the way I would defend a position. That is the opposite of what I want writing to do to my thinking.",
      ),
      p(
        "It shapes careers, too. A writer who called one big move correctly is often trapped by it, asked for the next call and the next, until the misses pile up quietly and the hit is still the thing they are known for. I would rather be known for a method than for a number.",
      ),
      pull("A target keeps the least useful part of the analysis and throws away the rest."),
      h(2, "What targets do to readers"),
      p(
        "This is the part I care about most. A number is easy to act on. Someone reads it, buys because the target is far above the current price, and sizes the position as if the target were likely. If it is wrong, and most targets are, the reader carries the loss while the writer moves on to the next call. I do not want my words to be the reason anyone takes a risk they have not thought through.",
      ),
      p(
        "There is a subtler effect as well. A number anchors. Even readers who are sceptical of the target start measuring the market against it, treating every move towards it as confirmation and every move away as an opportunity. The number quietly becomes part of how they see the chart, long after they have forgotten where it came from.",
      ),
      callout("warning", p("Nothing on this site is financial advice. I write about how I think, not about what anyone else should do with their money.")),
      h(2, "What I publish instead"),
      p("Refusing to give numbers is not the same as refusing to be specific. When I write about a market, I try to share what I actually use:"),
      ul(
        [b("Levels that would change my mind, "), "and why those levels rather than others."],
        [b("Scenarios with rough odds, "), "so it is clear what I think is likely and what I think is merely possible."],
        [b("The reasoning, "), "including the parts I am unsure about, so anyone can disagree with a specific step rather than with the conclusion."],
        [b("What I got wrong last time, "), "because a track record that only lists the hits is not a track record."],
      ),
      h(3, "What that looks like on the page"),
      p(
        "Instead of “this goes to such-and-such”, a note of mine might read: above last month’s high, the most likely path is a slow grind higher, and I would give it roughly six in ten. A weekly close back inside the old range means I am wrong, and I would expect the move down to be quicker than the move up. The outcome that would surprise me most is a flat month, so if that happens I should question the whole read rather than just the timing.",
      ),
      fig("cycles", "Every forecast quietly assumes the next wave will look like the last one. I would rather say that assumption out loud.", "center"),
      p(
        "This is more work to write and, I suspect, less satisfying to read. A number gives closure. A set of scenarios asks the reader to keep thinking. I have made peace with that; the readers I most want to reach are the ones who prefer the second.",
      ),
      h(2, "The exceptions"),
      p(
        "I am not a purist about this. When I write about something that has already happened, I am happy to talk about where prices went, because the past is not uncertain in the same way. And in my own journal I do write down specific expectations, privately, so I can check them later and keep myself honest. The rule is about what I publish as a forecast, not about what I am allowed to think. Those private numbers have been humbling to reread, which is itself a decent argument for keeping them private.",
      ),
      p(
        "If you see me break the rule, I would like to be told. That is half the reason for writing it down in public.",
      ),
    ],
  },
  {
    title: "Against the tyranny of the daily take",
    excerpt: "I publish when I have something to say rather than when the calendar says so, because the habit of having an opinion every day made my thinking worse.",
    category: "perspectives",
    cover: "flow",
    layout: "essay",
    daysAgo: 44,
    tags: ["attention", "writing"],
    body: ({ fig }) => [
      p(
        "Publishing every day trains me to notice what is easy to write about, not what is true or important. I learned this the slow way, during a year when I wrote a short market note every morning. The notes were fine. The thinking behind them got steadily worse.",
      ),
      h(2, "What the schedule did"),
      p(
        "A daily deadline rewards speed and novelty. Each morning I needed something new to say, so I paid attention to whatever had changed overnight, which is mostly noise. Slow ideas, the ones that needed a month of watching before they were worth a paragraph, never made it in. There was always something louder.",
      ),
      fig("columns", "A page fills whether or not there is anything to say. I would rather leave it empty for a week.", "right"),
      p(
        "Worse, the take hardened me. Once I had written a view on Monday, I was reluctant to contradict it on Tuesday, so I didn’t, and readers got a week of consistent opinions instead of an honest one. Consistency is a fine quality in a method. In a running commentary it is often just stubbornness on a schedule.",
      ),
      h(2, "What I do now"),
      ul(
        "Write every day, privately, in a notebook nobody reads.",
        "Publish only when an idea has survived a few weeks in that notebook.",
        "Let gaps in the schedule be gaps, rather than filling them with something.",
      ),
      p(
        "The notebook turned out to be where the daily habit belonged all along. Writing every day is good for me; it is how I find out what I think. Publishing every day was the mistake, because it took a private tool for thinking and turned it into a public performance that needed feeding.",
      ),
      p("This magazine publishes when there is something to say. Some weeks that means three pieces. Some months it means one."),
      pull("Write when there is something to say, not when the calendar says so."),
      p(
        "I know the cost. Regular publishing builds an audience, and irregular publishing is easy to forget. I would rather have fewer readers who trust that each piece was worth my time than more readers trained to expect a take every morning. If that means growing slowly, I can live with it; slowness has been good to me in most other places.",
      ),
    ],
  },
  {
    title: "Most indicators are opinions with decimal places",
    excerpt: "Every indicator on my chart is a set of choices someone made about the past, and I try to remember that before treating its output as a fact.",
    category: "perspectives",
    cover: "funding",
    layout: "standard",
    daysAgo: 87,
    tags: ["backtesting", "process"],
    body: ({ fig }) => [
      p(
        "An indicator looks objective. It has a formula and a value to two decimal places. But every one of them is built on choices: which period, which price, how much weight to give the recent past. Change the choices and the signal changes with them.",
      ),
      p(
        "A fourteen-period RSI is not more correct than a twelve-period one. It is just more popular, which matters for a different reason: popular settings tell me what other people are looking at, and where they might all act at once.",
      ),
      fig("trend", "An average is a summary with an opinion about how much the past matters. The opinion lives in the period I chose.", "center"),
      p(
        "So I treat indicators the way I treat any opinion. I want to know who made it, what it assumes and when it tends to be wrong. If I cannot answer those three questions, I take it off the chart. I am down to two, and I can explain both of them without looking anything up.",
      ),
    ],
  },
];
