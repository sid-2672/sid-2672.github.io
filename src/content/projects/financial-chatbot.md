---
title: "Financial Chatbot"
num: "04"
chapter: reason
repo: "https://github.com/sid-2672/financial-chatbot"
summary: "An agent that writes and executes real Python against your portfolio data instead of guessing numbers — LangChain + Gemini 2.5 Flash with explicit anti-hallucination guardrails."
tags: ["LangChain", "Gemini", "Streamlit"]
order: { recruiter: 1, professor: 6 }
depth:
  - label: "Problem"
    text: "LLMs are unreliable at arithmetic; most \"chat with your data\" demos quietly hallucinate numbers."
  - label: "Approach"
    text: "Pandas dataframes are treated as tools the agent can call — it writes actual filter/aggregate code against Holdings and Trades data and executes it, so a wrong answer traces back to bad data, not a hallucinated one."
  - label: "Guardrail"
    text: "Explicit instruction to refuse out-of-scope questions rather than answer generically, keeping the agent scoped to what it can actually verify."
---
