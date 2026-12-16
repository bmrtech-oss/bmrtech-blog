---
title: AI Can Build Your App. It Can't Build Your Platform. Or Its Trust.
description: >-
  The reusable core—framework, platform, or shared component—is where AI does
  little to nothing, and where trust actually lives
date: 2026-12-16
draft: false
tags:
  - AI Engineering
  - Systems Design
  - Platform Engineering
---
--- 

I heard it again last week. "We can build that with AI in hours."

And honestly, it's true—for a certain kind of "build." You can absolutely get a working prototype in hours. A component that compiles, passes generated tests, and demos cleanly. That's real value. I'm not going to pretend otherwise. But it's not the thing anyone actually needs when they ask for something reusable.

The confusion is between producing an artifact and producing dependable behavior. AI compresses the first. It doesn't automatically compress the second. And the gap between them is where integration debt lives.

## The Two Supplies

There are two supplies in software: code supply and trust supply. AI has made code supply nearly free. Trust supply is untouched, and it always comes from the same five places: contracts, verification, provenance, ownership, and the willingness to be accountable when things break.

An agent can help draft pieces of all five. It can't ratify them, bear the business risk, or be on call at 2 a.m. That's not a limitation of this year's models. It's structural. Accountability is a social arrangement, not a capability.

Fred Brooks said it plainly in *No Silver Bullet*: "The hardest single part of building a software system is deciding precisely what to build." That hasn't changed. We've just made writing it down much faster.

## The Hardware Illusion

The hardware analogy is seductive. Look at a car, a plane, even a small hardware unit. It's assembled from reusable, purpose-built components that fit together through standard interfaces. Why can't software be the same?

Because hardware modularity is enforced by things software doesn't have by default: physics, tolerances, certifications, tooling, and manufacturing economics. A connector either fits or it doesn't. A part is certified or it isn't. A component is worth standardizing because you're making millions of them.

Software has no automatic tolerances. Its "connectors" are semantic: timing, errors, state, security, data meaning, and assumptions. A payment component isn't a box with a pinout—it carries implicit contracts about idempotency, retries, auth, compliance, and failure modes. Those leak across every boundary.

And the honest secret about hardware: a car or plane is not assembled from arbitrary reusable parts. It uses platforms, standard connectors, certified processes, and a great deal of bespoke integration. A part is trusted only after certification and testing. Hardware modularity is expensive and amortized over volume. Software reuse has no such forcing function—which is why "just make it reusable" so often produces a framework nobody can safely adopt.

## What "Hours" Actually Buys

With AI, hours gets you:

- a happy-path prototype
- a local component that passes generated tests
- an adapter that works against a mocked dependency
- a plausible-looking framework skeleton
- a refactor that looks clean in a diff

All useful. None of it is trust.

Trust is not a property of a component in isolation. It's a relation:

> component + contract + context + evidence + owner + failure history

```
                     AI compresses this layer
                               ▼
    ┌────────────────────────────────────────┐
    │  ARTIFACT   code · tests · adapters    │  hours
    │             docs · pipelines           │
    └────────────────────────────────────────┘
    ══════════════════════════════════════════  ← adoption happens here
    ┌────────────────────────────────────────┐
    │  TRUST      contracts · verification   │  quarters
    │             provenance · ownership     │
    │             accountability (on-call)   │
    └────────────────────────────────────────┘
                               ▲
                    AI can't compress this layer
```

## Why the Reusable Core Is the Hardest Case

A reusable component has many consumers, which means many contexts. Each context brings different assumptions about data semantics, error handling, auth, tenancy, latency, consistency, versioning, and observability. Reuse doesn't just multiply usage. It multiplies semantic surface area.

So the reusable core is not "an app done once." It's a long-lived commitment to consumers you haven't met. It needs:

**Contracts and non-goals.** Not just a function signature, but what the boundary means: error model, idempotency, versioning, deprecation—and explicit statements of what is not supported.

**Ownership.** Who patches the CVE, who is on call, who approves a breaking change, who pays the maintenance cost.

**Verification evidence.** Proof that the system behaves correctly under failure, load, attack, and evolution—not just that the happy-path test passes.

**Provenance.** Where the code came from, what it depends on, and what supply-chain risk it carries.

**Versioning and deprecation.** A migration path for future consumers.

None of this is "writing code" in the narrow sense. It is governance, evidence, and accountability.

This is why universal reusable trusted components are so rare. The ones that exist—TCP, SQL, POSIX, object storage APIs—are narrow, standardized, governed, and backed by institutions and conformance tests. They are not "born reusable." They are the product of enormous maintenance work.

## A Small Failure, Repeated

Here's a small failure I've seen in different forms, and it's worth sitting with because it's the whole argument in miniature.

A team asked an agent to write an adapter between two internal services. The agent produced one in an afternoon: clean code, a dozen unit tests, all green. The adapter retried on failure, as good adapters do. What nobody had specified—and nobody had tested—was that the downstream service's write endpoint wasn't idempotent. Under normal load the retries never fired. Under a brief network hiccup, one request became two, and the second one corrupted a record.

The tests had mocked the downstream service and asserted that the retry happened. They proved the code did what the agent intended. They did not prove the downstream service could survive it.

This is what we mean when we say AI accelerates the artifact and leaves the trust layer untouched. The code was fast, clean, and wrong in a way no local test could see. Rich Hickey has a word for the underlying habit: complecting—to interleave, entwine, or braid things together. We keep complecting the artifact layer and the trust layer and calling the result "done." They are not the same layer. They are not owned by the same process, and they are not produced by the same kind of work.

## The Oracle Problem

The failure above has a name. When the agent writes both the code and the tests from the same interpretation, the tests only prove the code matches the agent's assumption. Circular evidence: fast local progress, late systemic failure.

Donald Knuth famously said, "Beware of bugs in the above code; I have only proved it correct, not tried it." AI has inverted this. We now "try it" constantly via generated code, but we have not "proved it correct." The burden of proof still rests on an independent oracle—a contract, a conformance suite, a real integration harness, a human who understands the domain.

An agent can help build that oracle. It cannot *be* the oracle for its own output.

## What AI Changes—and What It Doesn't

AI is a force multiplier on whatever process you already have. If the process is strong—contracts, testbeds, ownership, provenance—agents accelerate the production of evidence: more tests, more refactors, more adapters, more documentation.

If the process is weak, agents multiply debt faster. More code, more dependencies, more unverified assumptions, more integration surface. The ratio of trusted behavior to code can fall even as code volume rises.

So the precise claim is this: **AI increases the supply of code. It does not automatically increase the supply of trust.** AI can help build trust—but only inside a regime that already values it.

## A Checklist Before Calling Anything "Reusable"

1. **What is the contract, and what are the non-goals?** If the answer is "it works for our case," it's not reusable.
2. **Who owns it—patching, on-call, breaking changes, funding?** A component without an owner is a liability.
3. **What verification evidence exists beyond generated happy-path tests?** Failure modes, load, security, upgrade paths.
4. **What is the provenance and supply-chain story?** SBOM, dependency policy, source of generated code.
5. **How will it version, migrate, and deprecate?** The consumers you haven't met are the real test.

If those answers exist, AI is a great multiplier. If they don't, you have a prototype—not a reusable component.

## An Open Question

The reusable core is the sharpest version of this pattern. But once you see the two supplies, you start seeing them at other stages of the SDLC too.

Take testing. An agent can write a thousand tests in an hour. But if it wrote the code too, those tests may encode the same misunderstanding. The oracle—the thing that decides what "correct" means—still has to come from somewhere independent. **Who owns that oracle?** If the answer is "the agent," you've just asked the same interpreter to grade its own exam.

Now ask the wider question: **at which stages of your own SDLC has AI compressed the artifact layer while leaving the trust layer untouched?**

You don't need a table to find them. Just look for the moment a generated artifact needs an independent judge—and ask who owns that judge. If nobody does, you've found another instance of the same pattern.

The pattern repeats. But that's a longer essay.

## The Honest Version

Hours for a prototype. Quarters for a trust regime. AI compresses the first. The second is still yours to build.

The strange part—and maybe the useful part—is that an AI agent can explain this boundary even though it cannot solve it. That's not false modesty. It's a structural fact: the bottleneck moves from code production to context governance. AI can accelerate work inside a trust regime. It cannot replace the regime.

The next time you hear "we can build it with AI in hours," don't argue about speed. Ask the five questions. If the answers are there, celebrate. If they're not, you're looking at a demo—not the thing you can depend on.

---
