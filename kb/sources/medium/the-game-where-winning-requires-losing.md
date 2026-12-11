---
title: "The Game Where Winning Requires Losing."
url: "https://algorithm-alchemist.medium.com/the-game-where-winning-requires-losing-5a180643fb69"
date: "2026-08-14"
fetched: "2026-12-11"
---

Two years ago I was bored, scrolling through the variant list on Lichess, and I clicked on something called Antichess. I have been playing it in my free time ever since. My rating there is around 1600 — and before anyone corrects me in the comments, that is not Elo. Lichess runs on Glicko-2, chess.com runs on Glicko-1, and FIDE is the one still using actual Elo. Three numbers that look identical and mean nothing to each other.

You win by losing everything.

Whenever I explain this to someone, I get the same response. Not confusion — a shrug. “What is the point? Why not just play normal chess?” For a long time I did not have a good answer. It felt like a gimmick to me too, a novelty mode you play twice and abandon.

Then I started reading about how engines handle it, and I realised the shrug is the interesting part. Because that one flipped clause — win by having nothing instead of everything — does not make this a lighter version of chess. It quietly breaks almost every assumption we have built into how machines evaluate a position. Material counting stops working. Mobility becomes a liability. The search tree changes shape. And the same architecture that solved Go loses here to a hand-tuned function written by a person.

It turns out the most instructive thing I have ever encountered about reward functions was sitting in a variant list, and I clicked on it by accident.

## The Rules Are Four Lines Long

Antichess — also called Losing Chess, Giveaway, or Suicide Chess depending on which corner of the internet you are standing in — changes almost nothing about the board. Same pieces, same starting position, same movement rules.

What changes is this. Captures are compulsory: if you can take a piece, you must take it. If you have multiple captures available, you choose which one, but you cannot decline. There is no castling. And the king loses all of its special status — there is no check, no checkmate, the king can simply be captured like a pawn, and a pawn can even promote into a king.

You win when you have no pieces left, or when you have no legal moves at all.

Four lines. That is the entire specification. And every one of those four lines is a landmine for a chess engine.

## Your Evaluation Function Just Became A Lie

If you have ever looked at how a traditional chess engine thinks, you know the first thing it does is count material. Pawn is one, knight and bishop are three, rook is five, queen is nine. Then it adds smaller adjustments on top — mobility, pawn structure, king safety, control of the center. Material dominates everything. You can write a genuinely mediocre-but-functional chess engine using nothing but material counting and a search loop.

So the obvious move for Antichess is to flip the signs. Queen is now negative nine. Pawn is negative one. Having less stuff is good, so score having less stuff.

This does not work, and understanding why it does not work is the whole point.

Think about what a queen actually is in this game. It is a piece with enormous reach, which means it is a piece that can be forced to capture from anywhere on the board. Your opponent can dangle a pawn six squares away and your queen is legally obligated to go eat it. A queen is not a nine-point asset and it is not a nine-point liability either. It is a nine-point lever, and whether the lever helps you or destroys you depends entirely on who is holding the other end.

The same piece is catastrophic in one position and a winning weapon two moves later. There is no constant you can multiply it by.

Mobility does the same thing. In standard chess, more available moves is straightforwardly good — a cramped position is a losing position. In Antichess, having many legal moves means you have many ways to be manipulated. Having exactly one legal move sometimes means you are safe, because your opponent cannot steer you anywhere. Low mobility, which every chess engine on earth treats as a penalty, is frequently an asset.

And then there is tempo. Because captures are forced, the real game is not about acquiring anything. It is about arranging the board so that the other player is compelled to eat. You are not playing to gain material. You are playing to make your opponent unable to refuse.

Notice what has happened. Every term in the evaluation function still exists. Material, mobility, tempo — all still there, all still measurable. But the relationship between each term and the actual objective has become non-linear and position-dependent. You did not need to invert your evaluation. You needed to throw it away and ask what “good” means from scratch.

That is not a chess problem. That is what happens to every metric you inherit when the objective underneath it moves.

## The Search Tree Is Not A Tree

There is a second consequence of forced captures, and this one is a gift rather than a curse.

Standard chess gives you somewhere around thirty to thirty-five legal moves in a typical position. That is the branching factor, and it is the reason chess is hard for computers — each additional ply multiplies your work by thirty.

Antichess, in the middle of a forcing sequence, gives you one or two.

When Mark Watkins was working on his proof that Antichess is a won game for White, he documented what his search trees actually looked like. For a single opening line — 1.e3 b5 — the finished proof tree had a little over 108 million nodes. Of those, about 99.7 million were internal nodes and only 8.3 million were terminal. Roughly ninety-two percent of the tree had children.

He explains why plainly: a win in this game usually contains a long run of forced Black replies, and when you alternate those with single White moves, you get long chains of nodes that each have exactly one child.

Sit with that image for a second. In chess, the search space is a bush — it explodes outward and your entire job is pruning it. In Antichess, large stretches of the search space are a rope. It goes forward, not outward.

Which is exactly why the people who solved this game did not use alpha-beta pruning as their primary tool. They used proof-number search, an algorithm built for proving that a specific claim holds rather than for evaluating who is slightly better. You do not prune a rope. You follow it.

Watkins started in late 2011 and finished on the tenth of October, 2016, when the last stubborn defense fell. The answer, after five years: 1.e3 wins for White. The game is weakly solved.

He is remarkably unromantic about it. He states outright that the work contained no great scientific advance, that it started as a hobby, and that formidable hardware plus stubborn perseverance mattered more than any clever idea. There is a lesson in that too, but it is a different article.

## Then Somebody Pointed AlphaZero At It

Here is where it gets interesting for anyone who works in machine learning.

In 2021, a master’s thesis out of TU Darmstadt built an engine called MultiAra — the AlphaZero recipe, a policy-and-value network guiding Monte Carlo tree search, applied to eight Lichess variants including Antichess. This is the same architectural family that flattened Go, chess, and shogi.

The Antichess run was serious. Over a million training games. Nearly seventy-two million training samples. Sixty rounds of reinforcement learning self-play on datacenter GPUs. It started from a supervised model trained on strong human games, and it improved a lot — roughly three hundred and forty Elo over its own starting point, and about three hundred and seventy Elo of gain measured against Fairy-Stockfish.

And at the end of all of it, in Antichess, it still lost.

Fairy-Stockfish beat it by somewhere around a hundred and thirty Elo. Not Fairy-Stockfish with a neural network loaded. Fairy-Stockfish running its handcrafted evaluation function — the old-fashioned kind, where a human sat down and wrote out the terms and tuned the weights by hand.

The deep reinforcement learning pipeline, given a million games and sixteen V100s, lost to a person who thought carefully about the rules.

It gets slightly worse. The Antichess model’s strength actually drifted down between update forty and update sixty at the longer time control. More training made it worse. And Antichess demanded the strictest data filter of any variant in the study — the human games had to come from players rated 2200 and above, where the other seven variants were fine with 1900 to 2000. The game punishes imprecision so hard that mediocre human games are actively poisonous as training data.

## The Whole Failure Fits In One Hyperparameter

The thesis is honest about the likely culprit, and this is the detail I cannot stop thinking about.

To make self-play produce varied games, you inject Dirichlet noise at the root of the search tree. It nudges up the probability of moves the network currently thinks are bad, so the agent explores instead of playing the same game forever. The run used a fixed alpha of 0.2 and a weight of 0.25 for every variant.

The author points out that DeepMind’s original algorithm scales that exploration by the number of legal moves available — and then names Antichess specifically as the variant where this matters, because in Antichess there are often only one, two, or three legal moves at all.

Think about what fixed exploration noise means when your action space has size two.

In chess, spreading a little probability mass across thirty-five candidate moves is a gentle nudge. In a forced-capture position with two legal options, that same nudge is a coin flip. You have not encouraged exploration. You have replaced the agent’s judgment with randomness at precisely the moments the game is most forcing — which, in Antichess, are the moments that decide everything.

The hyperparameter was not wrong. It was correct for an environment with a different shape, carried unexamined into an environment that did not have that shape.

Nobody misconfigured anything. Nobody wrote a bug. The pipeline ran, the loss went down, the policy accuracy looked fine, the model improved for forty updates and then quietly began getting worse. Every dashboard was green.

## Optimization Is Not The Hard Part Anymore

We are extremely good at optimization now. That is the honest state of the field. Hand somebody a differentiable objective, a simulator, and a rack of GPUs, and they will grind that objective into the ground.

What we are still bad at is specification. Stating what we actually want, in a form that survives contact with an optimizer that will take us completely literally.

Antichess is the cleanest demonstration of this I have ever found, because it is only a specification change. The board is identical. The pieces move identically. Nothing about the state space changed. One clause flipped — you win by having nothing instead of having everything — and suddenly material counting is a lie, mobility is a cost, the search tree changes topology, your exploration schedule is silently miscalibrated, and a proven-solved game defeats a system that solved Go.

Every metric survived the change. Every metric became meaningless.

This is the thing that should worry you about your own pipelines. Not that your model will fail to optimize your objective. It will optimize your objective. It will optimize the objective you wrote, which is a slightly different object from the one you meant, and the gap between those two things does not show up in your loss curve. It shows up forty updates later, or in production, as a number that drifts the wrong way for reasons nobody can name.

Open the hood. Ask what “good” actually means in this specific environment, with these specific rules, before you inherit a single default from the last problem you solved.

Because the queen is still worth nine points. It is just that now, that might be the worst news on the board.

## Sources and Further Reading

Everything factual in this piece is drawn from the following. I have tried to point at primary sources rather than summaries wherever possible.

## The proof that Antichess is solved

- Mark Watkins, “Losing Chess: 1. e3 wins for White” — the short-form paper, published in ICGA Journal Vol. 39, №2 (2017). PDF: https://lichess.org/@/tolius/blog/antichess-1-e3-wins-for-white-in-79/kmAYeHSC Source for: the rules definition used by researchers (compulsory captures, king as ordinary piece, promotion to king legal, no castling); the International vs. FICS stalemate rulesets; the completion date; and his own assessment that the work used proof-number search throughout and relied on hardware and perseverance rather than novel technique.
- Mark Watkins, “A status report on Losing Chess” — the longer working document. PDF: https://www.yumpu.com/en/document/view/19235342/a-status-report-on-losing-chess-magma Source for: the node counts on the 1.e3 b5 proof tree (108,066,622 total; 99,761,505 internal; 8,305,117 terminal) and his explanation of why long chains of single-child nodes are typical of this game. This is the single most useful document if you want the search-topology argument in detail.
- Chessprogramming Wiki — “Losing Chess” and “Mark Watkins” — https://www.chessprogramming.org/Losing_Chess and https://www.chessprogramming.org/Mark_Watkins Source for: the timeline (work began late 2011, 1.e3 c5 solved February 2015, 1.e3 b6 solved 10 October 2016), the LC1–LC4 ruleset variations, and Ben Nye’s earlier contributions.

## The 2025 follow-up work

- tolius, “Antichess: 1. e3 Wins for White in #79” — Lichess blog: https://lichess.org/@/tolius/blog/antichess-1-e3-wins-for-white-in-79/kmAYeHSC Source for: post-Watkins computation showing White wins in fewer than eighty moves even under the fifty-move rule, and the example of a position Watkins’ third revision solved in 163 moves that is actually winnable in 29. Useful if you want to make the point that “solved” and “optimally solved” are different claims.
- Antichess Solution Explorer — https://antichess.onrender.com/ A browsable, community-maintained set of opening solutions building on Watkins, Steenhuis, and Frâncu.

## The machine learning results

- Maximilian Alexander Gehrke, “Assessing Popular Chess Variants Using Deep Reinforcement Learning” — M.Sc. thesis, TU Darmstadt, July 2021. PDF: https://ml-research.github.io/papers/gehrke2021assessing.pdf This is the load-bearing source for the second half of the article. Specifically: the MultiAra Antichess run (1,155,661 training games, 71,761,920 samples, 60 model updates); the ~340 Elo gain over the supervised baseline and ~370 Elo gain against Fairy-Stockfish; the final ~130 Elo loss to Fairy-Stockfish’s classical handcrafted evaluation; the observation that Antichess strength declined between updates 40 and 60 at long time control; the 2200 Elo data cutoff for Antichess versus 1900–2000 for other variants; the fixed Dirichlet parameters (alpha 0.2, epsilon 0.25); and the discussion section noting that DeepMind scales exploration by the number of legal moves while this run did not, with Antichess named as the variant where that matters most.
- CrazyAra / MultiAra source — https://github.com/QueensGambit/CrazyAra The codebase MultiAra was built on, if you want to read the actual implementation.
- David Silver et al., “A general reinforcement learning algorithm that masters chess, shogi, and Go through self-play” — Science 362.6419 (2018), pp. 1140–1144. The AlphaZero paper, for the architecture being compared against.

## The engines

- Fairy-Stockfish — https://fairy-stockfish.github.io/, NNUE documentation at https://fairy-stockfish.github.io/about-nnue/, playing-strength notes at https://github.com/fairy-stockfish/Fairy-Stockfish/wiki/Playing-strength Source for: the fact that it defaults to a handcrafted evaluation function, that variant NNUE networks are generally several hundred Elo stronger where they exist, and — relevant to Antichess specifically — that the NNUE architecture had to be generalized to support variants without kings and with arbitrary piece types.
- Cătălin Frâncu’s Nilatac — https://catalin.francu.com/nilatac/, opening book browser at https://catalin.francu.com/nilatac/book.php, code at https://github.com/CatalinFrancu/nilatac A suicide-chess engine built mostly between 2001 and 2003, still active on Lichess. Frâncu estimates roughly twenty percent of the solving work was done by engines other than Watkins’, including his own. Its opening book is designed so that every leaf is solvable within a two-million-node proof-number search — a nice example of a retrieval layer built precisely around where search runs out.

## Tablebases

- Niklas Fiekas’ Antichess Syzygy tables — https://chessprogramming.org/Niklas_Fiekas
- shakmaty-syzygy changelog — https://crates.io/crates/shakmaty-syzygy Source for: only six pieces are supported in the Antichess variants, and for the wonderfully specific bug fix correcting a distance-to-zeroing off-by-one in Antichess endgames where a capture can be forced into a losing outcome. Good detail if you want to note that even the ground truth had edge cases.

## Rating systems

- Lichess, “Chess rating systems” — https://lichess.org/page/rating-systems Source for: FIDE uses Elo, chess.com uses Glicko-1, Lichess uses Glicko-2 starting at 1500, and Lichess additionally weights rating changes by color, awarding more for results with the black pieces.

## Background

- Branching factor — https://en.wikipedia.org/wiki/Branching_factor Source for the standard-chess figure of roughly 31–35 legal moves per position.