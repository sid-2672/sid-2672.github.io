---
title: "Mlops as a GIF."
url: "https://algorithm-alchemist.medium.com/mlops-as-a-gif-2b6028bd7330"
date: "2026-06-01"
fetched: "2026-12-11"
---

Everyone wants to build AI, but only the chosen ones want to scale it.

I have spent the last few months trying to actually learn MLOps, and I kept running into the same wall.

Every resource teaches you a slice. One tutorial obsesses over training a model and stops the moment the accuracy looks good. Another throws you straight into Kubernetes without ever explaining where the model came from. A third spends forty minutes on data cleaning and never mentions that a real system has to do this again next week, and the week after, forever.

I had a hundred puzzle pieces and no picture on the box.

Then I came across the diagram above, and something clicked. It is not a fancy diagram. It is just boxes and arrows. But for the first time, I could see the whole machine at once, and I could see the one thing nobody had told me out loud.

MLOps is not a ladder you climb once and finish. It is a loop. The arrows curl back on themselves. The end feeds the beginning. The system is alive.

Let me walk you through the entire map, box by box, the way I wish someone had walked me through it on day one.

## The Lie of the Straight Line

When you start out, you carry a mental model that looks like a checklist.

Get data. Clean it. Train a model. Deploy it. Done.

A straight line. A ladder with five rungs. Climb to the top and you are finished.

This mental model is the single biggest reason MLOps feels confusing. Because the moment you look at a real lifecycle diagram, the straight line is nowhere to be found. Instead you see dashed arrows looping from the far right of the picture all the way back to the far left. The monitoring system at the end is talking to the model development in the middle. The applications people use are quietly feeding fresh data back into the data sources at the very start.

The truth is that a deployed model is not a finished product. It is a living thing in a changing world, and the world does not sit still for you. The data shifts. User behaviour changes. The model that was brilliant in January is quietly rotting by June.

So forget the ladder. The right picture is a circulatory system. Blood goes out, blood comes back, and the heart keeps pumping. Once you see MLOps as a loop instead of a list, every confusing box on that diagram suddenly has a reason to exist.

Let us start where the blood starts. The raw, ugly, real-world data.

## It Begins with a Mess: Data Sources

Look at the top of the map. Before any clever modelling happens, you have Data Sources, and they come in three flavours.

Structured data is the polite, well-behaved guest. Neat rows and columns sitting in a database. Every value is where it should be. This is the data tutorials love, because it never embarrasses anyone.

Semi-structured data is the guest who shows up with their own rules. JSON files, XML, CSVs. There is a pattern, but it bends. Fields go missing. Nesting goes three levels deep when you expected one.

Unstructured data is the guest who walks in covered in mud. Raw text files. Emails. Documents written by a human who had no idea a machine would ever read them. There is no schema here. There is just chaos with meaning buried inside it.

Here is the part nobody tells beginners. In the real world, most of your data is the muddy guest, not the polite one. The clean dataset you download for a tutorial is a fantasy. Real projects pull from all three sources at once, and they rarely agree with each other.

This is the raw material of your craft. And just like a chef does not cook with vegetables straight out of the soil, you cannot model with data straight out of the source. It has to be collected first. Which brings us to the lake.

## Dump First, Sort Later: Ingestion and the Data Lake

Notice the arrow at the bottom left. Batch Ingestion flows into a Data Lake.

Ingestion is simply the act of pulling data in from all those messy sources and carrying it somewhere central. Batch ingestion means you do it in scheduled chunks, say every night at 2 a.m., rather than the instant each new record appears.

And the data lake is the place it all lands.

The cleanest way to understand a data lake is to think of the junk drawer in your kitchen. You know the one. Batteries, takeaway menus, a screwdriver, three dead pens, a charging cable for a phone you no longer own. You did not sort any of it. You just needed somewhere to throw things so they were not lost.

A data lake is that junk drawer, scaled to terabytes. The whole philosophy is: store everything in its raw form first, worry about organising it later. You do not throw data away just because you cannot use it today. You might need it next year for a model you have not even imagined yet.

This is a deliberate design choice, and it is the opposite of what a tidy person’s instinct tells them to do. Store now. Sort later. The sorting happens in the next stage.

## The Unglamorous Laundry: The Data Pipeline

Here is where the magic supposedly begins, except it is not magic at all. It is laundry.

The Data Pipeline on the map runs through four steps: Validate, Clean, Standardise, Curate.

Validate is checking the pockets before the wash. Is this data even usable? Are required fields present? Did someone log a person’s age as 400? You catch the garbage before it contaminates everything downstream.

Clean is the actual wash. You handle missing values, remove duplicates, fix the obvious errors. The grime comes out.

Standardise is making everything speak the same language. One source writes dates as DD/MM/YYYY, another as MM-DD-YY. One stores temperature in Celsius, another in Fahrenheit. You force them all into one consistent format, the same way you would not fold one shirt and crumple the next.

Curate is folding everything neatly and putting it where it belongs, ready to be used.

I want to be blunt about this stage, because the tutorials are not. This is where you will spend most of your time. Not on the exciting model. On the laundry.

There is an old saying in this field, and it has not aged a day: garbage in, garbage out. The most sophisticated neural network in the world, trained on filthy data, will confidently produce filthy answers. A mediocre model trained on clean data will quietly beat it every single time. The pipeline is not the boring prelude to the real work. The pipeline is the real work.

## Speaking the Model’s Language: Feature Engineering

Your data is now clean. But a model cannot read the world the way you do.

This is the job of Feature Engineering, and the map breaks it into Extract Features and Select Features.

A machine learning model does not understand “Tuesday” or “the customer seemed annoyed” or “this email looks like spam.” It understands numbers. So feature engineering is the act of translating your clean, human-readable data into the numerical signals a model can actually learn from.

Extracting features is creating those signals. From a raw timestamp, you might extract the hour of day, the day of the week, whether it was a holiday. One column becomes three, each one a clue you are handing to the model.

Selecting features is the discipline of throwing clues away. More signals is not better. Feed a model fifty noisy, irrelevant columns and it will get distracted, the same way you cannot concentrate in a room with fifty conversations happening at once. You keep the signals that matter and ruthlessly cut the rest.

Think of it as packing a suitcase for a friend who can only understand the contents by their weight. You cannot just throw your whole wardrobe in. You have to choose carefully and describe everything in the one language they understand. That translation work is feature engineering, and it is where a lot of the genuine craft lives.

## The Tiny Box Everyone Obsesses Over: Model Development

Now we arrive at the part everyone thinks MLOps is about. Model Development. On the map it is four steps in a tight little loop: Code, Train, Validate, Evaluate.

You write the code that defines the model. You train it by feeding it your engineered features. You validate it against data it has never seen, to check it is learning patterns and not just memorising. You evaluate whether it is actually good enough to be useful.

And then, look closely, there is an arrow looping straight back to Code. You almost never get it right the first time. You tweak, retrain, re-evaluate. This inner loop spins many times before anything leaves the lab.

Here is the uncomfortable truth this diagram makes obvious. Model development is one box out of many. The actual machine learning, the part with the brains and the beakers in the icons, is a small fraction of the whole picture.

This is the great illusion of tutorial hell. People think machine learning is the model. They spend ninety percent of their energy on the one box that, in a real system, is maybe ten percent of the work. The data sources, the lake, the pipeline, the features, the deployment, the monitoring, all of that scaffolding is what turns a clever model into a working system. The model alone is just a brain in a jar. Impressive, and completely useless until you connect it to a body.

## Crating It Up: Deployment

A trained model sitting on your laptop helps no one. It has to get out into the world. That is Model Deployment, and the map shows three steps: Package, Containerise, Deploy.

Packaging is bundling the model together with everything it needs to run. The model file alone is not enough. It needs its exact library versions, its dependencies, its instructions.

Containerising is the step that solves the oldest curse in software: “but it works on my machine.” A container is a shipping container for code. Before standardised shipping containers, loading a cargo ship was chaos, because every crate was a different shape. Once the world agreed on one standard box, anything could be shipped anywhere on any vessel. A software container does the same thing. It wraps your model and its entire environment into one standard box that runs identically on your laptop, on a server, or in the cloud.

Deploying is putting that container somewhere real users can reach it.

If you read my piece on escaping tutorial hell, this is exactly where first principles pay off. Once you understand that deployment is just moving a self-contained box onto a remote computer and starting it, the intimidating tools stop being magic. They are just doing those steps for you, faster.

## Where the Model Finally Earns Its Keep: Serve and Consume

The model is live. Now it has to do a job.

Serve exposes the model through an API. An API is just a waiter. The application asks a question through the waiter, the model in the kitchen produces an answer, and the waiter carries it back. The application never has to know how the kitchen works.

Consume is the other side of that conversation. Applications call the API, and through those applications, the User finally interacts with everything you built. Every messy data source, every load of laundry, every feature you engineered, all of it exists so that a person can get one useful answer at the right moment without ever knowing the machinery behind it.

For a lot of people, this feels like the finish line. The model is serving real predictions to real users. Ship it, walk away, celebrate.

This is exactly where the straight-line thinkers get destroyed. Because the most important box on the entire map is the one they ignore.

## The Box That Makes It a Loop: Monitor

Look at the Monitor on the right of the diagram. The icon is a screen with a heartbeat line running across it, like a hospital EKG. That choice is not an accident. The system has a pulse, and monitoring is how you check that it is still alive.

A deployed model starts dying the moment it goes live. The world it learned from keeps moving. A fraud model trained on last year’s scams does not recognise this year’s. A recommendation model trained on winter shopping habits looks lost in summer. The data drifts. The patterns shift. Quietly, with no error message and no crash, your accurate model becomes a confidently wrong one.

Monitoring is the smoke detector. It watches the live predictions and the incoming data, and it raises a hand when something starts to slip.

But watch what the monitoring arrows actually do on the map. They are dashed, and they loop backwards. One runs back to Model Development, telling it to retrain. Another runs back to Feature Engineering, telling it the signals need rethinking. And the application’s data flows all the way back to the original Data Sources, because every real interaction is new data the system can learn from tomorrow.

That is the whole secret. That is why this is a loop and not a ladder.

Those backward arrows are what people mean when they say MLOps, not data science. Anyone can train a model once. The hard, valuable, engineering-grade skill is building the loop that lets a system notice it is decaying and heal itself. Regular software has continuous integration and continuous deployment. Machine learning systems add a third one that the diagram is built around: continuous training. The model never truly finishes. It just keeps going around the loop.

## The Mindset Shift

When I first started, I thought learning MLOps meant collecting tools. Learn this framework, memorise that command, click through that cloud console. I was trying to climb a ladder, one rung of trivia at a time.

This one diagram broke that habit for me. MLOps is not a stack of tools. It is a single living loop, and every tool you will ever learn is just a way to make one box on that loop run better. Once you hold the whole map in your head, you stop being lost. A new tool is no longer a mystery. It is just a sharper instrument for a part of the machine you already understand.

So the next time a tutorial drops you into the middle of a pipeline with no context, do not panic. Pull up the map. Ask one question: which box am I standing in right now, and which arrow am I about to follow?

Answer that, and you stop being a tourist who memorised one street. You become someone who can read the entire city.

And in machine learning, the person who can see the whole loop is the person who builds systems that last.

If this map helped, you might also like my piece on escaping MLOps tutorial hell and building pipelines from first principles. Same obsession, different angle: stop accepting black boxes, open the hood, and learn how the engine actually turns the wheels.