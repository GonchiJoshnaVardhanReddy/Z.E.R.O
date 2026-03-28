#!/usr/bin/env python3
"""
MCP Sensor Agent
Lightweight endpoint telemetry simulator for the Explainable Zero-Day Malware Detection Platform.
"""

import argparse
import json
import random
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
from urllib import error, request

try:
    import msvcrt  # Windows-only, optional advanced shortcut mode
except Exception:  # pragma: no cover
    msvcrt = None


BANNER = "MCP Sensor Active – Streaming Behavioral Telemetry"
SIGNATURE_TYPES = [
    "loader_behavior_pattern",
    "ransomware_encryption_pattern",
    "credential_dumping_pattern",
    "fileless_execution_pattern",
    "persistence_registry_pattern",
]


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def log(message: str) -> None:
    print(message, flush=True)


def safe_json_load(path: Path) -> Dict[str, Any]:
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)


def load_config(config_path: Path) -> Dict[str, Any]:
    defaults = {
        "server_url": "http://localhost:3000",
        "stream_interval": 3,
        "mode": "single",
    }
    if not config_path.exists():
        return defaults
    loaded = safe_json_load(config_path)
    merged = {**defaults, **loaded}
    merged["stream_interval"] = max(1, int(merged.get("stream_interval", 3)))
    merged["server_url"] = str(merged.get("server_url", "http://localhost:3000")).rstrip("/")
    merged["mode"] = str(merged.get("mode", "single")).lower()
    return merged


def build_builtin_samples() -> List[Dict[str, Any]]:
    return [
        {
            "sample_id": "demo_loader_001",
            "file_name": "invoice_loader.exe",
            "behavior_sequence": [
                "spawned powershell.exe",
                "downloaded remote payload",
                "injected into explorer.exe",
                "modified registry autorun key",
                "opened outbound HTTPS connection",
            ],
            "signature": "loader_behavior_pattern",
        },
        {
            "sample_id": "demo_ransom_001",
            "file_name": "archive_recover.exe",
            "behavior_sequence": [
                "spawned cmd.exe",
                "enumerated local documents",
                "encrypted user files with random extension",
                "deleted shadow copies",
                "opened outbound HTTPS connection for key exchange",
            ],
            "signature": "ransomware_encryption_pattern",
        },
        {
            "sample_id": "demo_stealer_001",
            "file_name": "browser_patch_update.exe",
            "behavior_sequence": [
                "spawned rundll32.exe",
                "attempted credential access from browser store",
                "performed lsass memory probe",
                "packaged credential artifacts",
                "beaconed to external command endpoint",
            ],
            "signature": "credential_dumping_pattern",
        },
        {
            "sample_id": "demo_benign_001",
            "file_name": "benign_installer.exe",
            "behavior_sequence": [
                "spawned installer helper process",
                "wrote application files to program files",
                "created uninstall registry entry",
                "started application service",
                "connected to update endpoint",
            ],
            "signature": "benign_installer_pattern",
        },
    ]


def load_samples(sample_dir: Path) -> List[Dict[str, Any]]:
    if not sample_dir.exists():
        return build_builtin_samples()

    loaded: List[Dict[str, Any]] = []
    for sample_file in sorted(sample_dir.glob("*.json")):
        try:
            sample = safe_json_load(sample_file)
            if (
                sample.get("sample_id")
                and sample.get("file_name")
                and isinstance(sample.get("behavior_sequence"), list)
            ):
                loaded.append(sample)
        except Exception:
            log(f"[!] Skipping malformed sample file: {sample_file.name}")
    return loaded or build_builtin_samples()


def count_matching(sequence: List[str], keywords: List[str]) -> int:
    total = 0
    for event in sequence:
        lowered = event.lower()
        if any(keyword in lowered for keyword in keywords):
            total += 1
    return total


def rotate_signature(original: Optional[str]) -> str:
    if original in SIGNATURE_TYPES and random.random() > 0.25:
        return str(original)
    return random.choice(SIGNATURE_TYPES)


def add_metadata(sample: Dict[str, Any]) -> Dict[str, Any]:
    sequence = [str(item) for item in sample.get("behavior_sequence", [])]
    process_depth = max(2, min(8, count_matching(sequence, ["spawn", "inject", "powershell", "rundll32"]) + 1))
    network_count = count_matching(sequence, ["http", "https", "dns", "beacon", "network", "outbound", "c2"])
    registry_count = count_matching(sequence, ["registry", "autorun", "run key", "reg"])

    return {
        "sample_id": str(sample.get("sample_id", f"demo_{random.randint(1000, 9999)}")),
        "file_name": str(sample.get("file_name", "unknown_sample.bin")),
        "behavior_sequence": sequence,
        "signature": rotate_signature(sample.get("signature")),
        "timestamp": utc_now_iso(),
        "execution_duration": random.randint(3, 18),
        "process_tree_depth": process_depth,
        "network_connection_count": network_count,
        "registry_modification_count": registry_count,
    }


def derive_predict_payload(sample_payload: Dict[str, Any]) -> Dict[str, Any]:
    sequence = [str(item) for item in sample_payload["behavior_sequence"]]
    process_activity = [item for item in sequence if any(k in item.lower() for k in ["spawn", "inject", "powershell", "explorer", "rundll32", "process"])]
    api_calls: List[str] = []
    if any("inject" in item.lower() for item in sequence):
        api_calls.extend(["CreateRemoteThread", "WriteProcessMemory"])
    if any("credential" in item.lower() or "lsass" in item.lower() for item in sequence):
        api_calls.append("CryptUnprotectData")
    if any("registry" in item.lower() or "autorun" in item.lower() for item in sequence):
        api_calls.append("RegSetValueExW")

    file_writes = [item for item in sequence if any(k in item.lower() for k in ["download", "write", "encrypt", "file", "payload"])]
    registry_edits = [item for item in sequence if any(k in item.lower() for k in ["registry", "autorun", "run key", "reg"])]
    network_connections = [item for item in sequence if any(k in item.lower() for k in ["http", "https", "dns", "beacon", "network", "outbound", "c2"])]

    return {
        "sample_id": sample_payload["sample_id"],
        "filename": sample_payload["file_name"],
        "file_name": sample_payload["file_name"],
        "behavior_sequence": sample_payload["behavior_sequence"],
        "signature": sample_payload["signature"],
        "timestamp": sample_payload["timestamp"],
        "execution_duration": sample_payload["execution_duration"],
        "process_tree_depth": sample_payload["process_tree_depth"],
        "network_connection_count": sample_payload["network_connection_count"],
        "registry_modification_count": sample_payload["registry_modification_count"],
        "process_activity": process_activity,
        "api_calls": api_calls,
        "file_writes": file_writes,
        "registry_edits": registry_edits,
        "network_connections": network_connections,
        "execution_log": sequence,
    }


def post_json(url: str, payload: Dict[str, Any], timeout: int = 10) -> Tuple[bool, Dict[str, Any]]:
    data = json.dumps(payload).encode("utf-8")
    req = request.Request(url=url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with request.urlopen(req, timeout=timeout) as resp:
            body = resp.read().decode("utf-8")
            return True, json.loads(body) if body else {}
    except error.HTTPError as http_err:
        try:
            body = http_err.read().decode("utf-8")
            parsed = json.loads(body) if body else {}
        except Exception:
            parsed = {}
        parsed.setdefault("error", f"HTTP {http_err.code}")
        return False, parsed
    except Exception as ex:
        return False, {"error": str(ex)}


def send_prediction(server_url: str, predict_payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
    primary_ok, primary_resp = post_json(f"{server_url}/api/predict", predict_payload)
    mirror_ok, _mirror_resp = post_json(f"{server_url}/predict", predict_payload)

    if not mirror_ok:
        log("[!] Warning: mirror endpoint /predict did not confirm response")

    if not primary_ok:
        log(f"[!] /api/predict failed: {primary_resp.get('error', 'unknown error')}")
        return None

    if not primary_resp.get("success"):
        log(f"[!] Prediction error: {primary_resp.get('error', 'unknown error')}")
        return None
    return primary_resp.get("data")


def send_analysis_record(server_url: str, sample_payload: Dict[str, Any], prediction: Dict[str, Any]) -> bool:
    analysis_payload = {
        **sample_payload,
        "prediction": prediction,
        "source": "mcp_sensor",
    }
    ok, response = post_json(f"{server_url}/api/analysis", analysis_payload)
    if not ok or not response.get("success"):
        log(f"[!] /api/analysis ingestion failed: {response.get('error', 'unknown error')}")
        return False
    return True


def send_stream_event(server_url: str, sample_payload: Dict[str, Any], prediction: Dict[str, Any]) -> None:
    anomaly = float(prediction.get("anomaly_score", 0.0))
    level = "critical" if anomaly > 0.9 else "high" if anomaly > 0.7 else "medium" if anomaly > 0.4 else "low"
    event_payload = {
        "category": "process events",
        "message": f"MCP sensor forwarded sample {sample_payload['file_name']} ({sample_payload['signature']})",
        "level": level,
        "sampleId": sample_payload["sample_id"],
    }
    post_json(f"{server_url}/api/stream-log", event_payload)


def maybe_send_alert(server_url: str, sample_payload: Dict[str, Any], prediction: Dict[str, Any]) -> bool:
    anomaly = float(prediction.get("anomaly_score", 0.0))
    if anomaly <= 0.7:
        return False

    severity = "critical" if anomaly > 0.9 else "high"
    confidence_percent = int(float(prediction.get("confidence", 0.0)) * 100)
    alert_payload = {
        "sampleId": sample_payload["sample_id"],
        "severity": severity,
        "behaviorSummary": " | ".join(prediction.get("behaviors", sample_payload["behavior_sequence"][:3])),
        "confidence": confidence_percent,
        "timelineSnapshot": " -> ".join(sample_payload["behavior_sequence"][:4]),
        "recommendedAction": "Isolate host and initiate triage workflow",
        "techniqueSummary": ", ".join(prediction.get("attack_mapping", [])),
        "timelinePreviewSnippet": " -> ".join(sample_payload["behavior_sequence"][:3]),
        "noveltyConfidence": confidence_percent,
    }
    ok, response = post_json(f"{server_url}/api/alerts", alert_payload)
    if not ok or not response.get("success"):
        log(f"[!] Alert submission failed: {response.get('error', 'unknown error')}")
        return False
    return True


def simulate_execution_timeline(sequence: List[str], delay_seconds: float = 0.45) -> None:
    timeline_labels = [
        "process spawn",
        "DLL injection",
        "registry persistence",
        "network beaconing",
        "credential access attempt",
    ]
    for idx, event in enumerate(sequence):
        stage = timeline_labels[min(idx, len(timeline_labels) - 1)]
        log(f"[>] {stage}: {event}")
        time.sleep(delay_seconds)


def execute_sample(server_url: str, raw_sample: Dict[str, Any]) -> None:
    sample_payload = add_metadata(raw_sample)
    predict_payload = derive_predict_payload(sample_payload)

    log(f"[+] Sample {sample_payload['file_name']} executed")
    log(f"[+] Signature matched: {sample_payload['signature']}")
    log("[+] Behavior sequence detected")
    simulate_execution_timeline(sample_payload["behavior_sequence"])

    log("[+] Sending telemetry to inference engine")
    prediction = send_prediction(server_url, predict_payload)
    if not prediction:
        log("[!] Prediction failed; sample processing aborted")
        return

    pred_label = str(prediction.get("prediction", "unknown")).replace("_", " ").title()
    log(f"[+] Prediction: {pred_label}")
    log(f"[+] Confidence: {float(prediction.get('confidence', 0.0)):.2f}")

    send_stream_event(server_url, sample_payload, prediction)
    analysis_ok = send_analysis_record(server_url, sample_payload, prediction)
    alert_ok = maybe_send_alert(server_url, sample_payload, prediction)

    if analysis_ok:
        log("[+] Dashboard updated successfully")
    else:
        log("[!] Dashboard update failed")

    if alert_ok:
        log("[+] High-anomaly alert created")


def choose_batch_samples(samples: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    labels = ["loader", "ransom", "stealer", "benign"]
    chosen: List[Dict[str, Any]] = []
    for label in labels:
        match = next(
            (
                sample
                for sample in samples
                if label in sample.get("file_name", "").lower()
                or label in sample.get("signature", "").lower()
            ),
            None,
        )
        if match:
            chosen.append(match)
    if len(chosen) >= 4:
        return chosen
    unique = []
    seen = set()
    for sample in chosen + samples:
        sid = sample.get("sample_id", str(id(sample)))
        if sid not in seen:
            unique.append(sample)
            seen.add(sid)
    return unique[:4]


def build_keyboard_sample(kind: str) -> Dict[str, Any]:
    if kind == "S":
        return {
            "sample_id": f"demo_susp_{random.randint(100,999)}",
            "file_name": "suspicious_loader_dropper.exe",
            "behavior_sequence": [
                "spawned powershell.exe",
                "injected into explorer.exe",
                "modified registry autorun key",
                "opened outbound HTTPS beacon",
            ],
            "signature": "loader_behavior_pattern",
        }
    if kind == "B":
        return {
            "sample_id": f"demo_benign_{random.randint(100,999)}",
            "file_name": "trusted_installer_setup.exe",
            "behavior_sequence": [
                "spawned installer helper process",
                "created application folder",
                "registered uninstall key",
                "checked update endpoint",
            ],
            "signature": "benign_installer_pattern",
        }
    return {
        "sample_id": f"demo_zeroday_{random.randint(100,999)}",
        "file_name": "unknown_poly_loader.bin",
        "behavior_sequence": [
            "spawned rundll32.exe",
            "downloaded encrypted stage payload",
            "fileless execution in memory",
            "token manipulation attempt",
            "periodic command-and-control beaconing",
        ],
        "signature": random.choice(SIGNATURE_TYPES),
    }


def interactive_key() -> Optional[str]:
    if not msvcrt:
        return None
    if not msvcrt.kbhit():
        return None
    key = msvcrt.getwch().upper()
    if key in {"S", "B", "Z", "Q"}:
        return key
    return None


def stream_mode(
    server_url: str,
    samples: List[Dict[str, Any]],
    interval: int,
    interactive: bool,
) -> None:
    idx = 0
    if interactive:
        log("[i] Keyboard shortcuts active: S=suspicious, B=benign, Z=zero-day, Q=quit")
    while True:
        sample = samples[idx % len(samples)]
        execute_sample(server_url, sample)
        idx += 1

        for _ in range(interval):
            if interactive:
                key = interactive_key()
                if key == "Q":
                    log("[i] Exiting stream mode.")
                    return
                if key in {"S", "B", "Z"}:
                    execute_sample(server_url, build_keyboard_sample(key))
            time.sleep(1)


def main() -> int:
    parser = argparse.ArgumentParser(
        description="MCP endpoint telemetry sensor simulator for malware behavior streaming."
    )
    parser.add_argument("--stream", action="store_true", help="Enable continuous telemetry every interval")
    parser.add_argument("--batch", action="store_true", help="Run multi-sample batch simulation")
    parser.add_argument("--interactive", action="store_true", help="Enable S/B/Z/Q keyboard shortcuts")
    parser.add_argument("--config", default="config.json", help="Path to config.json")
    parser.add_argument(
        "--sample-dir",
        default="mcp_samples",
        help="Folder containing sample behavior JSON files",
    )
    args = parser.parse_args()

    base_dir = Path(__file__).resolve().parent
    config = load_config((base_dir / args.config).resolve())
    server_url = config["server_url"]
    interval = int(config["stream_interval"])
    sample_dir = (base_dir / args.sample_dir).resolve()
    samples = load_samples(sample_dir)
    if not samples:
        log("[!] No samples available; exiting.")
        return 1

    print("=" * 70)
    print(BANNER)
    print("=" * 70)
    log(f"[i] Server: {server_url}")
    log(f"[i] Sample source: {sample_dir}")

    if args.batch:
        for sample in choose_batch_samples(samples):
            execute_sample(server_url, sample)
        return 0

    if args.stream or config.get("mode") == "stream":
        try:
            stream_mode(server_url, samples, interval, args.interactive)
            return 0
        except KeyboardInterrupt:
            log("\n[i] Stream interrupted by user.")
            return 0

    execute_sample(server_url, random.choice(samples))
    return 0


if __name__ == "__main__":
    sys.exit(main())
