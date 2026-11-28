"""An in-memory stand-in for the GenLayer runtime, just big enough to execute
contracts/claimline.py for real: storage, messages, time, transfers, a fake
web and a scripted model, and a consensus step that runs the contract's own
leader and validator functions.

It proves the contract's rules offline. It does NOT prove anything about the
live network; docs/END-TO-END.md says what only a live run can show."""
from __future__ import annotations

import datetime
import importlib.util
import sys
import types
import typing
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CONTRACT = ROOT / "contracts" / "claimline.py"


class UserError(Exception):
    pass


class NoConsensus(Exception):
    pass


class Result:  # noqa: D101
    pass


class Return(Result):
    def __init__(self, calldata):
        self.calldata = calldata


class Address:
    def __init__(self, value):
        self.as_hex = str(value).lower()

    def __eq__(self, other):
        return isinstance(other, Address) and other.as_hex == self.as_hex

    def __hash__(self):
        return hash(self.as_hex)


class TreeMap(dict):
    pass


class World:
    """Everything outside the contract."""

    def __init__(self):
        self.web: dict[str, tuple[int, str]] = {}
        self.llm: typing.Callable[[str], str] = lambda prompt: "{}"
        self.now = 1_800_000_000
        self.time_source = "raw"   # raw (gl.message.raw) | legacy (gl.message_raw) | message | none
        self.sender = "0x" + "0" * 40
        self.value = 0
        self.transfers: list[tuple[str, int]] = []
        self.balance = 0
        # one entry per validator: (web, llm) overrides; None means "same world"
        self.validators: list[tuple[dict | None, typing.Callable | None]] = [(None, None), (None, None)]
        self._leader_web = None
        self._leader_llm = None


W = World()


class _Web:
    @staticmethod
    def get(url, headers=None):
        status, body = W.web.get(url, (404, ""))
        return types.SimpleNamespace(status=status, body=body.encode("utf-8"))

    @staticmethod
    def render(url, mode="text"):
        status, body = W.web.get(url, (404, ""))
        if status >= 400:
            raise RuntimeError("render failed")
        return body


def run_nondet_unsafe(leader_fn, validator_fn):
    leader_value = leader_fn()
    saved_web, saved_llm = W.web, W.llm
    try:
        for web, llm in W.validators:
            W.web = web if web is not None else saved_web
            W.llm = llm if llm is not None else saved_llm
            if not validator_fn(Return(leader_value)):
                raise NoConsensus("validators did not agree")
    finally:
        W.web, W.llm = saved_web, saved_llm
    return leader_value


class _Decorator:
    def __call__(self, fn):
        return fn

    def payable(self, fn):
        return fn


def _contract_interface(cls):
    class Wrapped:
        def __init__(self, address):
            self.address = address

        def emit_transfer(self, value=0):
            W.transfers.append((self.address.as_hex, int(value)))
            W.balance -= int(value)
            assert W.balance >= 0, "the contract paid out more than it held"

    return Wrapped


def install():
    gl = types.ModuleType("genlayer")
    gl.contract = types.SimpleNamespace(Contract=object)
    gl.storage = types.SimpleNamespace(TreeMap=TreeMap)
    gl.public = types.SimpleNamespace(write=_Decorator(), view=lambda fn: fn)
    gl.evm = types.SimpleNamespace(contract_interface=_contract_interface)
    gl.nondet = types.SimpleNamespace(web=_Web, exec_prompt=lambda p: W.llm(p))
    # v0.4: run_nondet is the old run_nondet_unsafe; the old name no longer exists
    gl.vm = types.SimpleNamespace(UserError=UserError, Return=Return, Result=Result,
                                  run_nondet=run_nondet_unsafe)

    class _Msg:
        @property
        def datetime(self):
            if W.time_source != "message":
                raise AttributeError("datetime")
            return datetime.datetime.fromtimestamp(W.now, datetime.timezone.utc).isoformat()

        @property
        def value(self):
            return W.value

        @property
        def sender_address(self):
            return Address(W.sender)

    gl.message = _Msg()

    class _Raw(dict):
        def __init__(self, kind):
            super().__init__()
            self.kind = kind

        def __getitem__(self, key):
            if key == "datetime" and W.time_source == self.kind:
                return datetime.datetime.fromtimestamp(W.now, datetime.timezone.utc).isoformat().replace("+00:00", "Z")
            raise KeyError(key)

    gl.message.raw = _Raw("raw")          # v0.3+ location
    gl.message_raw = _Raw("legacy")       # pre-v0.3 location, kept so the contract can be shown to cope
    types_mod = types.ModuleType("genlayer.types")
    types_mod.u256 = int
    types_mod.u32 = int
    types_mod.Address = Address
    sys.modules["genlayer"] = gl
    sys.modules["genlayer.types"] = types_mod
    gl.types = types_mod
    return gl


def load_contract():
    install()
    spec = importlib.util.spec_from_file_location("claimline_contract", CONTRACT)
    module = importlib.util.module_from_spec(spec)
    sys.modules["claimline_contract"] = module
    spec.loader.exec_module(module)
    return module


def deploy(module):
    cls = module.Claimline
    inst = cls.__new__(cls)
    for name, ann in getattr(cls, "__annotations__", {}).items():
        if typing.get_origin(ann) is TreeMap:
            setattr(inst, name, TreeMap())
    inst.__init__()
    return inst


def reset():
    W.__init__()


def call(inst, method, *args, sender=None, value=0, now=None, **kwargs):
    if sender is not None:
        W.sender = sender
    if now is not None:
        W.now = now
    W.value = int(value)
    W.balance += int(value)
    W.transfers = []
    try:
        out = getattr(inst, method)(*args, **kwargs)
    except Exception:
        # a raise rolls the whole call back, value included
        W.balance -= int(value)
        raise
    finally:
        W.value = 0
    return out, list(W.transfers)
