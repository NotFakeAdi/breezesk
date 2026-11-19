/** Sample articles: Discoveries, and Journal. */
import { a, b, callout, em, fn, h, ol, p, pull, table, ul, type DemoArticle } from "./helpers";

export const DISCOVERIES_ARTICLES: DemoArticle[] = [
  {
    title: "The book that changed how I take notes",
    excerpt: "A short, slightly repetitive book about index cards changed my notes from a graveyard of highlights into the first draft of almost everything I write.",
    category: "discoveries",
    cover: "notebook",
    layout: "standard",
    daysAgo: 16,
    tags: ["books", "notes", "writing"],
    body: ({ fig, gallery }) => [
      p(
        "For most of my life my notes were a graveyard. Highlights from books, copied quotations, folders sorted by topic, all carefully kept and almost never visited again. I took notes because it felt like the responsible thing to do while reading, not because I had any plan for them.",
      ),
      p(
        "The book that changed that was Sönke Ahrens’s ",
        em("How to Take Smart Notes"),
        ". It is short, a little repetitive and occasionally oversold, and it contains one idea I badly needed.",
      ),
      h(2, "The idea"),
      p(
        "The book is built around the ",
        a("Zettelkasten", "https://en.wikipedia.org/wiki/Zettelkasten"),
        ", or slip-box, of Niklas Luhmann, a German sociologist who wrote dozens of books and hundreds of articles and credited much of that output to a wooden cabinet of index cards. Each card held a single idea, written in his own words, numbered and linked to other cards.",
      ),
      p(
        "What struck me was not the cabinet but the claim behind it: writing is not what happens after thinking, it is how thinking happens. Notes are not storage. They are the first draft of everything, made in small pieces, long before I know what the finished piece will be.",
      ),
      h(2, "What I changed"),
      ol(
        [b("One idea per note, in my own words. "), "If I cannot restate something without the book open, I have not understood it yet, and the note tells me so."],
        [b("Notes link to notes, not to folders. "), "A folder asks where something belongs. A link asks what it is related to, which is a far more interesting question."],
        [b("Three kinds of notes, kept apart. "), "Quick scraps captured during the day, notes on what I read with the source attached, and permanent notes that I rewrite properly."],
        [b("A weekly clear-out. "), "Every Sunday I turn the week’s scraps into permanent notes or throw them away. Most get thrown away, and that is fine."],
      ),
      p(
        "The clear-out is the step I skipped for the first two months, and it is the one that makes everything else work. Scraps are cheap and plentiful; a scrap that never becomes a proper note is just a more organised version of the old graveyard. Rewriting forces the question the book keeps asking: what do I actually think about this, and what does it connect to?",
      ),
      fig("spiral", "Notes compound. Each one points to the next, and over time the links matter more than any single card.", "center"),
      h(2, "What surprised me"),
      p(
        "The number of notes matters much less than the links between them. After a year I have around six hundred permanent notes, which is not many. But a note about reading the weekly close turned out to be linked, through a note on decision fatigue, to a note about Stoic attention. I would never have filed those together. The connection became an essay.",
      ),
      p(
        "Writing also became easier in a very specific way. I no longer start from a blank page. I start by pulling a dozen related notes onto the desk, arranging them and noticing what is missing. The gaps tell me what to read next. The draft, when it comes, is mostly assembly and rewriting rather than invention under pressure.",
      ),
      h(3, "How a note becomes a piece"),
      p(
        "A concrete example. Last spring I wrote a scrap on the back of a receipt: ",
        em("fewer decisions, fewer bad ones"),
        ". That evening it became a permanent note of four sentences, linked to an older note about position sizing and a newer one about checking prices before breakfast. Over the next month three more notes attached themselves to that cluster. When I sat down to write about my weekly routine, the outline was already there, waiting, and the piece took two evenings instead of two weeks.",
      ),
      gallery(
        ["dots", "columns"],
        "Loose notes on the left and a draft assembled from them on the right. The second only exists because I kept the first.",
        2,
      ),
      p(
        "The third surprise was how much better I read. Knowing that I will have to restate an idea in my own words changes how I hold a book. I read more slowly, argue in the margins and stop more often to ask what I actually think. I finish fewer books than I used to, and I remember far more of the ones I finish.",
      ),
      h(2, "What I would warn about"),
      ul(
        [b("The system can become the hobby. "), "It is easy to spend more time arranging notes than thinking with them. I have caught myself redesigning my numbering scheme instead of writing."],
        [b("The book oversells a little. "), "Luhmann was an unusual person working in unusual conditions. A box of cards will not turn anyone into him."],
        [b("Tools do not matter much. "), "I use plain text files and a search box. Paper works. So does almost any app that lets one note point to another."],
        [b("The first hundred notes will be bad. "), "Mine were too long, too vague and linked to nothing. I rewrote most of them later, and that rewriting taught me more than the book did."],
      ),
      callout(
        "insight",
        p(b("My test for a good note: "), "could I use it in a paragraph tomorrow without going back to the source? If not, it is a bookmark, not a note."),
      ),
      h(2, "Would I recommend it?"),
      p(
        "Yes, with a caveat. If you read a lot and remember little, it is worth an evening. Read it quickly, take the core idea and ignore the more breathless claims. Then start small: ten notes, in your own words, each linked to at least one other.",
        fn("I read the first English edition. Later editions are said to be revised, but I have not compared them."),
      ),
      p(
        "For me it turned reading from something I consumed into something I produced. Most of the pieces on this site began as a cluster of small notes that found each other, and I suspect most of the next ones will too. That alone has made it the most useful book I have read in years, which is an odd thing to say about a book whose subject is index cards.",
      ),
    ],
  },
  {
    title: "Five tools I actually kept this year",
    excerpt: "Out of dozens of tools I tried this year, these five survived daily use, and none of them are clever.",
    category: "discoveries",
    cover: "dots",
    layout: "standard",
    daysAgo: 50,
    tags: ["process", "notes"],
    body: ({ fig }) => [
      p(
        "Every year I try more tools than I should, and every year almost all of them fall away within a month. A tool earns its place by disappearing into the work. These five did, and they are boring in exactly the right way.",
      ),
      ol(
        [b("A paper notebook with numbered pages. "), "The numbers mean I can refer to a page from anywhere else, which turns a pile of paper into something I can actually search."],
        [b("A plain-text journal, one file per year. "), "It opens instantly, searches instantly and will still open in thirty years, which I cannot say for any app I have used."],
        [b("A single watchlist of no more than twelve names. "), "If I want to add one, I have to remove one. The limit forces a decision I would otherwise avoid."],
        [b("A timer for reading, not for working. "), "Forty-five minutes, phone in another room. Timing my work made it anxious; timing my reading made it happen."],
        [b("A one-page weekly review. "), "Three questions: what did I do, what did I learn, what will I stop doing. It takes fifteen minutes on a Sunday."],
      ),
      fig("notebook", "The notebook that survived: numbered pages, a margin and nothing else.", "right"),
      h(2, "What did not survive"),
      p("The casualties are just as instructive. Each of them added something; none of them removed anything."),
      ul(
        "A dashboard of twenty indicators that I checked constantly and acted on never.",
        "A habit-tracking app that turned habits into a score to protect.",
        "A second monitor, which mostly gave distractions somewhere to live.",
      ),
      p(
        "The common thread is that every tool I kept removes a decision rather than adding a feature. The ones I dropped all promised to help me do more. The ones I kept help me do less, more carefully, which is closer to what I actually wanted from them.",
      ),
      p(
        "I now give every new tool a simple trial: one month of daily use, then a week without it. If I miss it during that week, it stays. If I only notice its absence because I feel I ought to, it goes. Most tools fail the second half of that test.",
      ),
      p(
        "Next year I will try more tools than I should. I expect to keep one, at most.",
      ),
    ],
  },
  {
    title: "A walking route I keep coming back to",
    excerpt: "I have walked the same seven-kilometre loop a couple of hundred times, and its sameness turns out to be the whole point.",
    category: "discoveries",
    cover: "contours",
    layout: "feature",
    daysAgo: 95,
    tags: ["walking", "attention"],
    body: ({ fig }) => [
      p(
        "There is a loop of about seven kilometres from my front door that I have walked perhaps two hundred times. It climbs gently for the first third, crosses open ground where the wind always seems to be blowing, and comes back along a lane lined with hedges. Nothing about it is remarkable, which is exactly why I keep walking it.",
      ),
      p(
        "Because I know every turn, I do not have to pay attention to the route. That attention goes somewhere else instead, usually to whatever problem I left on the desk. I do not take headphones. The first twenty minutes are noisy in my head; the rest is surprisingly quiet.",
      ),
      fig("flow", "The open stretch where the wind comes across the fields. Most of my better ideas arrive here, or just after.", "center"),
      p(
        "A good number of the pieces on this site started on that loop. I am not sure it would work if the route were new each time; novelty would ask for the attention I am trying to give away.",
      ),
    ],
  },
];

export const JOURNAL_ARTICLES: DemoArticle[] = [
  {
    title: "Field notes from a month without a phone in the bedroom",
    excerpt: "For thirty nights I left my phone charging in the kitchen, and the effect on my mornings, my reading and my first decisions of the day was larger than I expected.",
    category: "journal",
    cover: "phases",
    layout: "feature",
    daysAgo: 27,
    tags: ["attention", "process"],
    body: ({ fig, gallery }) => [
      p(
        "The experiment was simple. For one month my phone would sleep in the kitchen and I would sleep in the bedroom. I bought a cheap alarm clock, put a notebook and a book by the bed, and wrote three lines each morning about the night before. These are those notes, tidied up a little.",
      ),
      h(2, "Week one: the reaching"),
      p(
        "Day one was mostly reaching for a phone that was not there. My hand went to the bedside table before I was properly awake, and again last thing at night, as if it were looking for a light switch in a house I had moved out of. By my count it happened eleven times on the first day.",
      ),
      p(
        "I also noticed what I was reaching for. It was not any particular app. It was the feeling of checking: confirming that nothing had happened overnight that needed me. Almost nothing ever had. The few things that had could, it turned out, wait until after breakfast.",
      ),
      p(
        "The evenings were harder than the mornings. Without the phone, the last half hour before sleep had nothing in it, and I had forgotten how to sit with that. I read, badly, for the first few nights, rereading the same page while my mind went looking for something to refresh. By the end of the week the page was winning more often than not.",
      ),
      h(2, "Week two: the texture changes"),
      p(
        "By day ten the mornings had a different texture: slower, quieter and noticeably more mine. Waking up became a few minutes of lying still and then getting up, rather than twenty minutes of scrolling in the half-dark. The first thing I saw each day was the room, then the window, and only much later a screen.",
      ),
      p(
        "Something else shifted that I had not expected. The low hum of anxiety I used to wake up with, which I had always put down to temperament, turned out to be partly a habit. Starting the day with other people’s news and other people’s opinions had been setting my mood before I had a chance to. Without them, I started most days roughly neutral, which is a better place to make decisions from.",
      ),
      fig("horizon", "The first hour of the day, reclaimed. I started noticing the light again.", "wide"),
      h(2, "What I measured"),
      p("I am suspicious of self-experiments that report only feelings, so I tracked three things in the bedside notebook."),
      table(
        ["Measure", "Before", "During the month", "Note"],
        ["Pages read before sleep", "About 5", "About 40", "Mostly fiction"],
        ["First look at the markets", "06:40", "09:15", "Typical day"],
        ["Impulsive decisions before 10:00", "4 a week", "1 a week", "By my own log"],
      ),
      p(
        "The reading change was the largest and the most pleasant. Without a phone in reach, the book was the most interesting thing in the room, and it won by default.",
        fn("All three numbers come from my own notebook. It is a sample of one, measured by the person hoping for a result, so I hold it loosely."),
        " The market check moved later because the first thing I saw each morning was no longer a price. When I did look, I looked once, deliberately, rather than grazing on it from bed.",
      ),
      h(2, "Week three: the boredom"),
      p(
        "The third week was harder than the first. The novelty had worn off, and on a few evenings I was simply bored, lying awake without the usual drip of small distractions. That boredom turned out to be useful. On four nights I got up and wrote something down, and two of those notes later became essays.",
      ),
      p(
        "I also caught myself bargaining. Surely the phone could come back as an alarm, just on weekdays. Surely I could keep it face down. Each of these sounded reasonable, and each would have quietly ended the experiment. Writing the bargains down in the notebook made them look as flimsy as they were.",
      ),
      gallery(
        ["notebook", "rings", "contours"],
        "From the month’s notebook, as I drew it: the morning page, the alarm clock’s tick, and the evening walk that replaced the scroll.",
        3,
      ),
      h(2, "What did not change"),
      ul(
        "I did not sleep noticeably longer. I fell asleep sooner, but woke at the same time.",
        "My total screen time during the day barely moved. The phone found other moments.",
        "I missed one message that mattered, from a friend, and replied the next morning. Nothing broke.",
      ),
      p(
        "That middle point is worth dwelling on. The experiment did not make me a different person; it moved one habit out of one room. Whatever pull the phone has during the day is still there. What changed is that the edges of the day, the first and last half hour, now belong to something else.",
      ),
      pull("The edges of the day turned out to be worth more than the middle."),
      h(2, "Week four and after"),
      p(
        "By the end of the month the rule no longer felt like an experiment. It is now a few months later and the phone still sleeps in the kitchen. The rule survives because it is simple and has almost no exceptions: travel and the occasional early flight, when I need the phone as an alarm and a ticket. Even then I notice the old reflex returning within a night or two, which is a useful reminder of how quickly it was built in the first place and how little it took to undo.",
      ),
      callout(
        "insight",
        p("A cheap alarm clock has done more for my attention than any app I have paid for. The best change I made all year cost almost nothing and removed a decision rather than adding one."),
      ),
      p(
        "I do not want to oversell this. It is one change, measured badly, by someone who wanted it to work. But it is also the easiest experiment I have run, and the one I would most happily recommend to a friend: thirty nights, one room, one rule. The worst that can happen is a slightly awkward first week.",
      ),
    ],
  },
  {
    title: "What I'm learning about writing in public",
    excerpt: "A year of publishing under my own name has taught me more about thinking than about writing, and most of the lessons are about slowing down.",
    category: "journal",
    cover: "columns",
    layout: "standard",
    daysAgo: 64,
    tags: ["writing", "process"],
    body: ({ fig }) => [
      p(
        "I started this magazine to have somewhere to put finished thoughts. It has turned out to be a machine for finding unfinished ones. These are the lessons so far, written down mainly so I can check next year which of them survived.",
      ),
      h(2, "What I got wrong at the start"),
      p(
        "For the first few months I wrote for an imagined crowd. I hedged every sentence, added caveats for people who would never read them and tried to sound like someone who had already arrived. The pieces were defensible and dull. The ones people actually wrote back about were the ones where I said plainly what I thought, why, and where I might be wrong.",
      ),
      h(2, "The lessons so far"),
      ol(
        [b("Write for one reader. "), "Every piece goes better when I picture a single, sceptical, intelligent person reading it, and worse when I picture an audience."],
        [b("Publish the reasoning, not just the conclusion. "), "A conclusion invites agreement or disagreement. Reasoning invites a conversation about the step where we part ways."],
        [b("Corrections are content. "), "The pieces where I explain what I got wrong get some of the best responses I receive."],
        [b("Short is harder. "), "A long draft is easy; cutting it to the part that matters takes as long again."],
        [b("The archive is the point. "), "Single pieces come and go. The archive is what shows whether the thinking holds together over time."],
      ),
      fig("notebook", "Every piece starts here, on squared paper, long before it has a title.", "right"),
      p(
        "The biggest change has been in how I think before I write. Knowing that a piece will be public makes me check my reasoning more carefully, and that care has spread into how I make decisions that will never be written about at all. I did not expect a writing habit to change how I trade, but it has.",
      ),
      pull("Writing in public is mostly a way of thinking more carefully in private."),
      p(
        "It has also made me more comfortable with being visibly unfinished. I used to wait until an idea felt complete. Now I publish when it feels honest, and I let the ",
        a("archive", "/archive"),
        " show how it changes. That is less tidy, and much closer to how my thinking actually works.",
      ),
    ],
  },
  {
    title: "Notes from a slow week",
    excerpt: "Nothing much happened this week, in the markets or at my desk, and I have tried to write down why that felt so good.",
    category: "journal",
    cover: "horizon",
    layout: "standard",
    daysAgo: 116,
    tags: ["notes", "attention", "walking"],
    body: ({ fig }) => [
      p(
        b("Monday. "),
        "Markets quiet. I did not open a chart until Wednesday and missed nothing. Read for two hours in the afternoon without once wanting to check anything.",
      ),
      p(
        b("Tuesday. "),
        "Walked the long loop. Came back with one idea, about why I distrust my own urgency, and wrote it on a card.",
      ),
      p(
        b("Wednesday. "),
        "Opened the weekly chart, confirmed nothing had changed, closed it again. Spent the morning answering letters I had been putting off for a month.",
      ),
      fig("rings", "Fewer things, held for longer. The week in one picture.", "center"),
      p(
        b("Thursday. "),
        "Rewrote a paragraph four times and kept the first version. Not wasted: I now know why the first one was right.",
      ),
      p(
        b("Friday. "),
        "Weekly review took ten minutes because there was so little to review. I want more weeks like this, and I suspect I will have to protect them deliberately.",
      ),
      p(
        b("Sunday. "),
        "Rereading the above, the pattern is obvious: the good days were the ones where I decided early what not to do.",
      ),
    ],
  },
];
