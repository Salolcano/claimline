"""Executes contracts/claimline.py against an in-memory runtime. Each test is one
rule the contract promises."""
import json
import random
import time
import unittest

from tests.direct import harness as h

C = h.load_contract()

CLIENT = "0x" + "c1" * 20
BUILDER = "0x" + "b2" * 20
MALLORY = "0x" + "d3" * 20
GEN = 10 ** 18

PAGE_OK = "Northgate Labs shipped version 1.0 of the Orbit SDK on 4 September 2026, with full documentation."
PAGE_BAD = "The Orbit SDK has not shipped and no release is planned."
URL_A = "https://orbit.example.com/release"
URL_B = "https://news.example.org/orbit-sdk"
URL_BAD = "https://broken.example.com/nothing"
QUOTE_OK = "shipped version 1.0 of the Orbit SDK on 4 September 2026"
QUOTE_BAD = "has not shipped and no release is planned"

R1, R2 = GEN // 10, GEN // 20            # 0.1 and 0.05 GEN


def scripted_llm(answer):
    def llm(prompt):
        if "REQUIREMENT K1:" in prompt:
            status, ev, quote = answer
            return json.dumps({"status": status, "evidence_id": ev, "quote": quote, "reason": "scripted"})
        return "{}"
    return llm


class Base(unittest.TestCase):
    def setUp(self):
        h.reset()
        self.c = h.deploy(C)
        self.t0 = h.W.now
        h.W.web = {URL_A: (200, PAGE_OK), URL_B: (200, PAGE_OK)}
        h.W.llm = scripted_llm(("SATISFIED", "E1", QUOTE_OK))

    def fund(self, rewards=(R1, R2), min_pub=1, sender=CLIENT, builder=BUILDER, value=None):
        ms = [{"text": f"Milestone {i + 1}: the SDK is released", "reward": str(r)} for i, r in enumerate(rewards)]
        out, _ = h.call(self.c, "create_bounty", "Ship the Orbit SDK", "Release it with docs", builder,
                        json.dumps(ms), self.t0 + 7 * 86400, 7 * 86400, min_pub,
                        sender=sender, value=sum(rewards) if value is None else value)
        return out

    def bounty(self, bid="B0001"):
        return json.loads(self.c.get_bounty(bid))

    def ms(self, mid="M1", bid="B0001"):
        return next(m for m in self.bounty(bid)["milestones"] if m["id"] == mid)

    def add(self, who, url, mid="M1"):
        out, _ = h.call(self.c, "add_evidence", "B0001", mid, url, "", sender=who)
        return json.loads(out)["evidence_id"]

    def verify(self, mid="M1", wait=61):
        h.W.now += wait
        out, _ = h.call(self.c, "request_verification", "B0001", mid, sender=MALLORY)
        return json.loads(out)

    def settle(self, mid="M1", wait=301):
        h.W.now += wait
        return h.call(self.c, "settle_milestone", "B0001", mid, sender=MALLORY)


class TestReads(Base):
    def test_list_reports_what_is_held_paid_and_returned(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.verify()
        self.settle()
        row = json.loads(self.c.list_bounties(0, 10))[0]
        self.assertEqual((row["paid_amount"], row["refunded_amount"], row["total"]), (str(R1), "0", str(R1 + R2)))
        self.assertEqual(int(row["total"]) - int(row["paid_amount"]) - int(row["refunded_amount"]), h.W.balance)


class TestHelpers(unittest.TestCase):
    def test_urls(self):
        self.assertEqual(C._check_url("https://Example.com/a#frag"), "https://example.com/a")
        for bad in ["http://example.com", "https://localhost/x", "https://10.0.0.1/x", "https://u:p@example.com/",
                    "https://example.com:8443/", "https://intranet", "", "ftp://example.com"]:
            with self.assertRaises(C._Refusal, msg=bad):
                C._check_url(bad)

    def test_a_builder_page_that_cannot_be_read_can_never_be_a_verdict(self):
        ev = [{"id": "E1", "side": "SUPPORT", "availability": C.A_MISSING, "publisher": "x.com"}]
        for status in (C.C_SATISFIED, C.C_UNSATISFIED, C.C_UNCERTAIN):
            self.assertEqual(C._derive(1, ev, [{"id": "K1", "status": status}]), C.R_INCOMPLETE)

    def test_client_pages_never_block_a_round_and_never_count_toward_the_floor(self):
        ev = [{"id": "E1", "side": "SUPPORT", "availability": C.A_READ, "publisher": "a.com"},
              {"id": "E2", "side": "CONTRADICT", "availability": C.A_UNREADABLE, "publisher": "dead.com"},
              {"id": "E3", "side": "CONTRADICT", "availability": C.A_READ, "publisher": "other.com"}]
        sat = [{"id": "K1", "status": C.C_SATISFIED}]
        self.assertEqual(C._derive(1, ev, sat), C.R_MET)
        self.assertEqual(C._derive(2, ev, sat), C.R_INCONCLUSIVE)     # the client's publisher is not an independent source

    def test_a_result_cannot_relabel_whose_page_is_whose(self):
        rows = [{"id": "E1", "side": "SUPPORT", "url": "https://a.example.com/x"}, {"id": "E2", "side": "CONTRADICT", "url": "https://b.example.com/y"}]
        conds = [{"id": "K1", "text": "x"}]
        ok = {"rules": C.RULES, "result": C.R_MET, "conditions": [{"id": "K1", "status": "SATISFIED"}],
              "evidence": [{"id": "E1", "side": "SUPPORT", "availability": "READ"}, {"id": "E2", "side": "CONTRADICT", "availability": "UNREADABLE"}]}
        self.assertTrue(C._well_formed(ok, conds, rows))
        forged = json.loads(json.dumps(ok))
        forged["evidence"][1]["side"] = "SUPPORT"                     # pretend the client's page is the builder's
        self.assertFalse(C._well_formed(forged, conds, rows))

    def test_time_parsing(self):
        self.assertEqual(C._parse_time("2026-09-26T20:06:34.271991Z"), 1790453194)
        self.assertEqual(C._parse_time("2026-09-26T20:06:34"), 1790453194)
        self.assertEqual(C._parse_time("nonsense"), 0)


class TestFunding(Base):
    def test_exact_value_funds_a_bounty(self):
        self.assertEqual(json.loads(self.fund())["bounty_id"], "B0001")
        b = self.bounty()
        self.assertEqual((b["total"], b["client"], b["builder"]), (str(R1 + R2), CLIENT, BUILDER))
        self.assertEqual(h.W.balance, R1 + R2)

    def test_wrong_value_is_refunded_not_trapped(self):
        for value in (R1 + R2 - 1, R1 + R2 + 1, 0):
            h.W.transfers = []
            out, sent = h.call(self.c, "create_bounty", "Ship the Orbit SDK", "", BUILDER,
                               json.dumps([{"text": "Milestone one is released", "reward": str(R1)},
                                           {"text": "Milestone two is released", "reward": str(R2)}]),
                               self.t0 + 7 * 86400, 7 * 86400, 1, sender=CLIENT, value=value)
            self.assertTrue(out.startswith("[REFUNDED]"), value)
            self.assertEqual(sum(v for _, v in sent), value)
        self.assertEqual(h.W.balance, 0)
        self.assertEqual(self.c.get_bounty("B0001"), "")

    def test_builder_cannot_be_the_funder_or_a_bad_address(self):
        for builder in (CLIENT, "0x123", "not an address"):
            self.assertTrue(self.fund(builder=builder).startswith("[REFUNDED]"), builder)

    def test_milestone_limits(self):
        self.assertTrue(self.fund(rewards=(1,)).startswith("[REFUNDED]"))               # below the minimum
        self.assertTrue(self.fund(rewards=(R2,) * 7).startswith("[REFUNDED]"))          # too many


class TestLifecycle(Base):
    def test_met_milestone_pays_the_builder_after_the_challenge_period(self):
        self.fund()
        self.add(BUILDER, URL_A)
        r = self.verify()
        self.assertEqual(r["result"], "MET")
        self.assertEqual(self.ms()["state"], "VERDICT_PROPOSED")
        h.W.now += 100
        with self.assertRaises(h.UserError):                       # the challenge period is enforced
            h.call(self.c, "settle_milestone", "B0001", "M1", sender=MALLORY)
        _, sent = self.settle(wait=250)
        self.assertEqual(sent, [(BUILDER, R1)])
        self.assertEqual(self.ms()["state"], "PAID")
        self.assertEqual(h.W.balance, R2)                          # milestone 2 is still held
        stats = json.loads(self.c.get_stats())
        self.assertEqual((stats["paid"], stats["paid_total"]), ("1", str(R1)))

    def test_milestones_settle_independently_and_the_bounty_completes(self):
        self.fund()
        self.add(BUILDER, URL_A, "M1")
        self.add(BUILDER, URL_A, "M2")
        self.verify("M1", wait=61)
        self.verify("M2", wait=0)
        self.settle("M1", wait=301)
        self.settle("M2", wait=0)
        self.assertEqual(self.bounty()["state"], "COMPLETED")
        self.assertEqual(h.W.balance, 0)

    def test_not_met_returns_the_reward_to_the_client(self):
        h.W.web[URL_B] = (200, PAGE_BAD)
        self.fund()
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_B)
        h.W.llm = scripted_llm(("UNSATISFIED", "E2", QUOTE_BAD))
        self.assertEqual(self.verify()["result"], "NOT_MET")
        _, sent = self.settle()
        self.assertEqual(sent, [(CLIENT, R1)])
        self.assertEqual(self.ms()["state"], "REFUNDED")

    def test_cancel_only_while_untouched(self):
        self.fund()
        _, sent = h.call(self.c, "cancel_bounty", "B0001", sender=CLIENT)
        self.assertEqual(sent, [(CLIENT, R1 + R2)])
        self.assertEqual(h.W.balance, 0)
        self.fund()
        h.call(self.c, "add_evidence", "B0002", "M1", URL_A, "", sender=BUILDER)
        with self.assertRaises(h.UserError):
            h.call(self.c, "cancel_bounty", "B0002", sender=CLIENT)
        with self.assertRaises(h.UserError):
            h.call(self.c, "cancel_bounty", "B0002", sender=MALLORY)


class TestSafeguards(Base):
    def test_only_builder_and_client_can_register_pages(self):
        self.fund()
        with self.assertRaises(h.UserError):
            h.call(self.c, "add_evidence", "B0001", "M1", URL_BAD, "", sender=MALLORY)
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_B)
        sides = {e["side"] for e in self.ms()["evidence"]}
        self.assertEqual(sides, {"SUPPORT", "CONTRADICT"})

    def test_the_other_party_cannot_replace_or_withdraw_my_page(self):
        self.fund()
        eid = self.add(BUILDER, URL_A)
        for method, args in (("replace_evidence", ("B0001", "M1", eid, URL_B)), ("remove_evidence", ("B0001", "M1", eid))):
            with self.assertRaises(h.UserError):
                h.call(self.c, method, *args, sender=CLIENT)

    def test_pages_cannot_be_read_the_instant_they_are_registered(self):
        self.fund()
        self.add(BUILDER, URL_BAD)
        with self.assertRaises(h.UserError):
            h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)

    def test_unreadable_page_moves_no_money_and_can_be_replaced(self):
        self.fund()
        bad = self.add(BUILDER, URL_BAD)
        r = self.verify()
        self.assertEqual(r["result"], "INCOMPLETE")
        self.assertEqual(self.ms()["state"], "NEEDS_EVIDENCE")
        self.assertEqual(h.W.balance, R1 + R2)
        h.W.now += 61
        h.call(self.c, "replace_evidence", "B0001", "M1", bad, URL_A, sender=BUILDER)
        h.W.now += 61
        out, _ = h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(json.loads(out)["result"], "MET")

    def test_reclaim_is_refused_while_there_is_still_time(self):
        self.fund()
        with self.assertRaises(h.UserError):
            h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=MALLORY)
        h.W.now += 14 * 86400 + 1
        _, sent = h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=MALLORY)
        self.assertEqual(sent, [(CLIENT, R1)])

    def test_replacing_a_page_in_the_challenge_period_voids_the_verdict(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.assertEqual(self.verify()["result"], "MET")
        h.W.now += 30
        h.call(self.c, "replace_evidence", "B0001", "M1", "E1", URL_B, sender=BUILDER)
        m = self.ms()
        self.assertEqual((m["state"], m["proposed_result"]), ("NEEDS_EVIDENCE", "NONE"))
        with self.assertRaises(h.UserError):
            h.call(self.c, "settle_milestone", "B0001", "M1", sender=MALLORY)

    def test_validators_who_found_a_page_differently_cannot_agree(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.add(BUILDER, URL_B)
        h.W.now += 61
        h.W.validators = [({URL_A: (200, PAGE_OK), URL_B: (503, "")}, None)]
        with self.assertRaises(h.NoConsensus):
            h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(self.ms()["rounds"], 0)

    def test_a_not_met_without_a_checkable_quotation_is_downgraded(self):
        h.W.web[URL_B] = (200, PAGE_BAD)
        self.fund()
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_B)
        h.W.llm = scripted_llm(("UNSATISFIED", "E2", "a sentence that is nowhere on the page"))
        self.assertEqual(self.verify()["result"], "INCONCLUSIVE")
        self.assertEqual(h.W.balance, R1 + R2)

    def test_a_validator_whose_page_lacks_the_quote_rejects_the_round(self):
        self.fund()
        self.add(BUILDER, URL_A)
        h.W.now += 61
        h.W.validators = [({URL_A: (200, "A page about something else entirely and nothing relevant.")}, None)]
        with self.assertRaises(h.NoConsensus):
            h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)

    def test_publisher_floor(self):
        self.fund(min_pub=2)
        self.add(BUILDER, URL_A)
        self.assertEqual(self.verify()["result"], "INCONCLUSIVE")
        self.add(BUILDER, URL_B)
        h.W.now += 61
        out, _ = h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(json.loads(out)["result"], "MET")


class TestSteward(Base):
    """The attack: the client registers a page it knows is unreadable, spends every
    verification round on unchanged evidence, and takes the reward back before the
    deadline and return window, so the builder is never paid."""

    URL_C = "https://third.example.net/x"
    URL_BAD2 = "https://also-broken.example.org/nothing"

    def test_a_client_page_that_cannot_be_read_does_not_stop_the_builder_being_paid(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_BAD)                                    # the client's dead link
        self.assertEqual(self.verify()["result"], "MET")
        pages = {e["id"]: e["availability"] == "READ" for e in self.ms()["round_log"][0]["evidence"]}
        self.assertEqual(pages, {"E1": True, "E2": False})          # recorded as not read, but set aside
        _, sent = self.settle()
        self.assertEqual(sent, [(BUILDER, R1)])

    def test_unchanged_pages_cannot_be_read_again_straight_away(self):
        self.fund()
        self.add(BUILDER, URL_BAD)
        self.assertEqual(self.verify()["result"], "INCOMPLETE")
        for _ in range(5):                                           # a stranger tries to burn attempts
            with self.assertRaises(h.UserError):
                h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(self.ms()["rounds"], 1)
        h.W.now += 3601                                              # a host that was down may have come back
        out, _ = h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(json.loads(out)["round"], 2)

    def test_using_up_rounds_never_opens_a_refund(self):
        self.fund()
        self.add(BUILDER, URL_BAD)
        self.add(CLIENT, self.URL_BAD2)
        for _ in range(3):                                           # as many rounds as the old limit
            self.assertEqual(self.verify(wait=3601)["result"], "INCOMPLETE")
            with self.assertRaises(h.UserError):
                h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=CLIENT)
        self.assertEqual(h.W.balance, R1 + R2)
        # the builder fixes their own page and is paid, so the reward was never lost
        h.call(self.c, "replace_evidence", "B0001", "M1", "E1", URL_A, sender=BUILDER)
        self.assertEqual(self.verify()["result"], "MET")
        _, sent = self.settle()
        self.assertEqual(sent, [(BUILDER, R1)])

    def test_the_client_cannot_restart_the_builders_wait(self):
        self.fund()
        self.add(BUILDER, URL_A)
        h.W.now += 61
        self.add(CLIENT, URL_B)                                      # a late change of the client's own
        out, _ = h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(json.loads(out)["result"], "MET")

    def test_pages_a_client_adds_and_removes_cannot_grow_without_limit(self):
        self.fund()
        for i in range(C.MAX_EVIDENCE_ROWS_PER_SIDE):
            eid = self.add(CLIENT, f"https://site{i}.example.org/p")
            h.call(self.c, "remove_evidence", "B0001", "M1", eid, sender=CLIENT)
        with self.assertRaises(h.UserError):
            self.add(CLIENT, "https://one-more.example.org/p")

    def test_a_replacement_in_the_challenge_period_voids_once_per_side_then_the_builder_is_paid(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_B)
        self.assertEqual(self.verify()["result"], "MET")
        h.W.web["https://other.example.org/p"] = (200, PAGE_OK)
        h.W.now += 30
        h.call(self.c, "replace_evidence", "B0001", "M1", "E2", "https://other.example.org/p", sender=CLIENT)
        self.assertEqual(self.ms()["state"], "NEEDS_EVIDENCE")
        self.assertEqual(self.verify(wait=0)["result"], "MET")        # read again straight away
        h.W.now += 30
        with self.assertRaises(h.UserError):                          # the client's one void is spent
            h.call(self.c, "replace_evidence", "B0001", "M1", "E2", URL_B, sender=CLIENT)
        _, sent = self.settle()
        self.assertEqual(sent, [(BUILDER, R1)])

    def test_a_void_is_refused_close_to_the_end_of_the_return_window(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_B)
        h.W.now = self.t0 + 14 * 86400 - 500                          # just inside the window
        out, _ = h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(json.loads(out)["result"], "MET")
        with self.assertRaises(h.UserError):
            h.call(self.c, "replace_evidence", "B0001", "M1", "E2", "https://late.example.org/p", sender=CLIENT)
        with self.assertRaises(h.UserError):                          # and the reward cannot be taken back meanwhile
            h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=CLIENT)
        _, sent = self.settle()
        self.assertEqual(sent, [(BUILDER, R1)])

    def test_normal_recovery_still_works_after_the_return_window(self):
        self.fund()
        self.add(BUILDER, URL_BAD)                                    # the builder's own page never works
        self.assertEqual(self.verify()["result"], "INCOMPLETE")
        h.W.now = self.t0 + 14 * 86400                                # the very end of the window
        with self.assertRaises(h.UserError):
            h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=MALLORY)
        h.W.now += 1
        _, sent = h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=MALLORY)
        self.assertEqual(sent, [(CLIENT, R1)])
        self.assertEqual(self.ms()["result"], "INCONCLUSIVE")         # no verdict against the builder

    def test_a_met_verdict_cannot_be_reclaimed_even_after_the_window(self):
        self.fund()
        self.add(BUILDER, URL_A)
        self.assertEqual(self.verify()["result"], "MET")
        h.W.now = self.t0 + 15 * 86400
        with self.assertRaises(h.UserError):
            h.call(self.c, "reclaim_milestone", "B0001", "M1", sender=CLIENT)
        _, sent = h.call(self.c, "settle_milestone", "B0001", "M1", sender=MALLORY)
        self.assertEqual(sent, [(BUILDER, R1)])

    def test_the_publisher_floor_counts_only_the_builders_independent_pages(self):
        self.fund(min_pub=2)
        self.add(BUILDER, URL_A)
        self.add(CLIENT, URL_B)                                       # a second publisher, but the client's
        self.assertEqual(self.verify()["result"], "INCONCLUSIVE")
        h.W.web[self.URL_C] = (200, PAGE_OK)
        self.add(BUILDER, self.URL_C)
        h.W.now += 61
        out, _ = h.call(self.c, "request_verification", "B0001", "M1", sender=MALLORY)
        self.assertEqual(json.loads(out)["result"], "MET")


class TestClock(Base):
    def test_time_is_found_wherever_the_runtime_puts_it(self):
        for source in ("raw", "legacy", "message"):
            h.W.time_source = source
            out, _ = h.call(self.c, "touch_clock", sender=CLIENT)
            self.assertEqual(int(out), h.W.now, source)

    def test_with_no_message_time_the_pinned_clock_is_used(self):
        h.W.time_source = "none"
        out, _ = h.call(self.c, "touch_clock", sender=CLIENT)
        self.assertLess(abs(int(out) - time.time()), 5)


class TestConservation(Base):
    def test_every_gen_that_goes_in_comes_out_exactly_once(self):
        rng = random.Random(3)
        for _ in range(20):
            h.reset(); self.c = h.deploy(C); self.t0 = h.W.now
            h.W.web = {URL_A: (200, PAGE_OK)}; h.W.llm = scripted_llm(("SATISFIED", "E1", QUOTE_OK))
            rewards = tuple(rng.randint(10 ** 15, 10 ** 18) for _ in range(rng.randint(1, 5)))
            self.fund(rewards=rewards)
            held = sum(rewards)
            for i in range(len(rewards)):
                mid = f"M{i + 1}"
                self.add(BUILDER, URL_A + f"?m={i}", mid)
                h.W.web[URL_A + f"?m={i}"] = (200, PAGE_OK)
            out = []
            for i in range(len(rewards)):
                mid = f"M{i + 1}"
                self.verify(mid, wait=61 if i == 0 else 0)
            for i in range(len(rewards)):
                _, sent = self.settle(f"M{i + 1}", wait=301 if i == 0 else 0)
                out.append(sum(v for _, v in sent))
            self.assertEqual(sum(out), held)
            self.assertEqual(h.W.balance, 0)


if __name__ == "__main__":
    unittest.main()
