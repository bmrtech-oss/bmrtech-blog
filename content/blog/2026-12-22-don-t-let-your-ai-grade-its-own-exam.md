---
title: Don't Let Your AI Grade Its Own Exam
description: >-
  Why green CI proves less than you think—and how to separate the generator from
  the judge
date: 2026-12-23
draft: false
tags:
  - AI Engineering
  - "Platform Engineering "
  - "Engineering Leadership  "
---
Last essay, we showed the retryable adapter: an AI-generated component, a dozen green tests, and a downstream endpoint that wasn't idempotent. One network hiccup, one write became two, and a record silently corrupted. CI noticed nothing.

That's the "all green" trap—and it has a name.

The same agent had written both the adapter and the mocked tests from the same prompt. So the tests didn't verify the system. They verified the agent's own interpretation of it.

You've essentially asked the student to write the exam, take the exam, and hand back an A+.

The fix isn't to slow down or stop using agents. It's to separate the generator from the oracle—an independent check that didn't write the code.

## Why Circular Testing Feels So Seductive

Nobody sets out to build a closed feedback loop. Teams drift into it because it looks remarkably like good engineering.

Three forces pull us straight into the trap:

**Speed theater.** A green test suite generated in 40 seconds feels like momentum. Writing a real contract or spinning up a local fault-injection proxy takes friction, and friction feels like a step backward when the agent is already done.

**Mocked-world bias.** Mocks are polite. They return the exact JSON shape you expect, never time out mid-write, never return a malformed 502 from a proxy, and never violate your assumptions about idempotency. Local mocks reward optimism.

**The illusion of coverage.** When an agent outputs 40 unit tests alongside a 200-line adapter, humans skim the line count and assume rigor. But coverage measures how many lines executed—not whether the code was tested against reality.

Edsger Dijkstra made this point decades ago: "Program testing can be used to show the presence of bugs, but never to show their absence."

When one interpreter writes both the code and the tests, the tests don't even show absence of bugs—they only show that the logic agrees with itself.

## The Separation Principle

The core architectural rule for an AI-first SDLC is simple: never let the interpreter that wrote the code define what "done" means.

```
CIRCULAR LOOP (Weak — fast local confidence, late failure)
┌──────────────────────────────────────────────────────────┐
│  Prompt  ──▶  Agent writes code + mocked tests  ──▶  CI  │
│                       ▲                            │     │
│                       └── grades its own work ─────┘     │
└──────────────────────────────────────────────────────────┘

INDEPENDENT LOOP (Strong — separate source of truth)
┌──────────────────────────────────────────────────────────┐
│  External Spec / Invariant / Real Dependency  (Human)    │
│                       │                                  │
│                       ▼                                  │
│         [ Independent Oracle / Judge ]                   │
│                       ▲                                  │
│                       │ pass / fail                      │
│  Prompt  ──▶  Agent writes implementation                │
└──────────────────────────────────────────────────────────┘
```

AI can help you build the oracle. In fact, that's one of the best uses of coding agents today. The catch is that it has to happen in a separate step, from a different specification, and with a human reviewing the boundary.

If the generator and the judge share the same prompt, the same assumptions, and the same context window, you don't have two checks. You have one opinion written twice.

## Three Independent Oracles That Actually Scale

An independent oracle is any verification mechanism derived from a different source of truth than the code under test. Here are three patterns that catch the exact failures mocked unit tests miss—using our retryable adapter as the running thread.

### 1. Consumer-Driven Contract Tests

**Fixes:** mismatched assumptions across service boundaries.

When an agent mocks a downstream service, it guesses. It guesses the response shape, the error codes, the pagination rules, and whether a POST is safe to retry. If it guesses wrong, the mock agrees with the guess and the suite passes.

A consumer-driven contract flips that dynamic. Instead of the adapter inventing a fake downstream, the downstream service publishes a real contract—its schema, error model, status codes, and semantic rules (including non-idempotency). The adapter is tested against that artifact, not its own mock.

```
POST /orders:
  requires_header: Idempotency-Key   # UUID; duplicate keys must return 200/409
  safe_to_retry: false               # without key, retries corrupt downstream state
```

Your adapter doesn't get to guess whether a POST is safe to retry. The contract makes the rule explicit—and CI fails if the adapter omits the header or retries blindly.

Where AI helps: once the contract exists, agents are great at generating the adapter to satisfy it and flagging places where the spec is ambiguous. Just don't let the agent author the contract by reading the adapter it just wrote.

### 2. Property-Based Testing

**Fixes:** happy-path tunnel vision.

Example-based unit tests check the three inputs the agent remembered to think about. Property-based tests check invariants—rules that must always hold true no matter what input arrives.

For our adapter, you don't just test one happy-path retry. You state the invariant: "Replaying the same request ID twice must never create two records." Then the test runner throws hundreds of weird edge cases—duplicates, out-of-order deliveries, empty payloads, boundary timestamps—at the code until it finds a counterexample that breaks the rule.

```python
@given(request_id=st.uuids(), payload=order_payloads(), attempts=st.integers(min_value=1, max_value=8))
def test_retry_is_idempotent(adapter, ledger, request_id, payload, attempts):
    for _ in range(attempts):
        adapter.send_order(idempotency_key=request_id, payload=payload)

    assert ledger.count_records_for(request_id) == 1
```

If attempts can be greater than 1 and the assertion fails, the adapter isn't safe behind retries—no matter what the unit mocks say.

Teams historically skipped property-based testing because writing generators and properties felt tedious. Agents eliminate that friction. A human names the invariant; the agent writes the generator.

### 3. Lightweight Fault Injection

**Fixes:** silent failure under real-world stress.

Local tests almost never time out, drop connections, or return a 503 halfway through a write. So retry logic, circuit breakers, and rollback paths look great in a diff and fail the first time production has a bad day.

Fault injection puts those failures inside your integration harness before users see them. You deliberately inject slow responses, dropped packets, duplicate events, and partial failures, then check whether the system degrades cleanly—or corrupts state.

Spinning up a local proxy or test harness that injects controlled latency and failure modes used to take days of plumbing. An agent can wire up that harness in minutes, giving you real failure-mode evidence before you merge.

**The common thread:** agents are excellent at generating the oracle once a human names the invariant or the contract. They're dangerous when the oracle comes from the same model.

## Matching Oracle Weight to Blast Radius

Not every piece of code needs three independent oracles. If you force formal contracts and fault-injection harnesses onto a throwaway script, you just traded AI speed for bureaucracy.

Match the weight of the oracle to the blast radius of the change:

| Blast radius | What to use |
|---|---|
| Disposable prototype or internal one-off | Local happy-path tests. Move fast, keep it small, throw it away if it outgrows its scope. |
| Single-team production feature | Contract-test the external boundary and cover the obvious error paths. |
| Shared platform, core library, or anything touching money or state | All three—contracts, property-based invariants, and lightweight fault injection—plus a named human owner accountable when it breaks. |

## Where the Human Actually Sits Now

When writing boilerplate takes minutes instead of days, the bottleneck isn't typing speed anymore. It's deciding what must never break—and making sure the test suite can prove it without trusting the code under test. That's the new senior work: authoring the invariants, reviewing the contracts, owning the oracle.

> Let the AI sprint in the implementation lane. Put your engineering judgment in the judge's chair.

## A 4-Question PR Check Before Merging AI-Generated Core Code

1. **Independence:** did the test suite derive from a different source of truth than the implementation?
2. **Failure modes:** which real-world failure—retry, timeout, malformed payload, duplicate event—would break this right now?
3. **Invariants:** what rule must never be violated, and what test actually enforces it?
4. **Mock survival:** if every agent-generated mock disappeared tomorrow, would these tests still catch a breaking change?

## An Open Question

Last essay, we split software into two supplies: code supply and trust supply. AI makes code supply nearly free; trust supply still takes contracts, verification, provenance, ownership, and accountability.

Independent oracles solve the verification gap for a single service boundary. They don't solve the harder organizational question that follows: who owns the oracle across teams?

If the producer team owns the contract, they have an incentive to keep it vague. If the consumer team owns it, they have no authority to enforce it. If a platform team owns it, they become a bottleneck.

At the boundary where AI writes the code, the hardest engineering problem isn't generating another test. It's deciding who gets to say what "correct" means—and who answers the page when the oracle got it wrong.

## Closing: Speed Without Illusion

Hours for an artifact. Quarters for a trust regime.

Independent oracles don't undo the speed AI gives you—they make it safe to keep. Once the generator and the oracle live in separate lanes, you stop hoping the green checkmark means what it says, and start shipping fast code you can actually sleep on.

---