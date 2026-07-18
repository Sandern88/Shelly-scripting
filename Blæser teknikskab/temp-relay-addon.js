// Shelly Plus 1 script:
// Controls relay 0 from a Shelly Add-on temperature sensor with hysteresis.

let CONFIG = {
  switchId: 0,
  tempComponent: "temperature:101", // Adjust if your sensor uses another component id
  setpointComponent: "number:200", // Custom component "Temperature Setpoint"
  mode: "cooling", // cooling: ON >= setpoint, OFF <= setpoint - hysteresisC
  hysteresisC: 3.0,
  checkEveryMs: 10000,
  debugLogEachCheck: true
};

function setRelay(on, tempC, reason) {
  Shelly.call(
    "Switch.Set",
    { id: CONFIG.switchId, on: on },
    function (res, errCode, errMsg) {
      if (errCode !== 0) {
        print("ERROR: Switch.Set failed:", errCode, errMsg);
        return;
      }
      print(
        "Relay",
        on ? "ON" : "OFF",
        "| temp:",
        tempC,
        "| reason:",
        reason
      );
    }
  );
}

function evaluate() {
  let tempStatus = Shelly.getComponentStatus(CONFIG.tempComponent);
  if (!tempStatus || tempStatus.tC === undefined || tempStatus.tC === null) {
    print("ERROR: Temperature sensor not available:", CONFIG.tempComponent);
    return;
  }
  let setpointStatus = Shelly.getComponentStatus(CONFIG.setpointComponent);
  if (
    !setpointStatus ||
    setpointStatus.value === undefined ||
    setpointStatus.value === null
  ) {
    print(
      "ERROR: Setpoint component not available or has no value:",
      CONFIG.setpointComponent
    );
    return;
  }

  let tempC = tempStatus.tC;
  let setpointC = setpointStatus.value;
  let sw = Shelly.getComponentStatus("switch:" + String(CONFIG.switchId));
  if (!sw || sw.output === undefined) {
    print("ERROR: Switch status unavailable for id", CONFIG.switchId);
    return;
  }

  let relayOn = sw.output;
  if (CONFIG.debugLogEachCheck) {
    print(
      "Check | temp:",
      tempC,
      "| setpoint:",
      setpointC,
      "| mode:",
      CONFIG.mode,
      "| relay:",
      relayOn ? "ON" : "OFF"
    );
  }

  if (CONFIG.mode === "cooling") {
    if (!relayOn && tempC >= setpointC) {
      setRelay(true, tempC, "cooling threshold reached (setpoint " + setpointC + ")");
    } else if (relayOn && tempC <= setpointC - CONFIG.hysteresisC) {
      setRelay(
        false,
        tempC,
        "cooled below setpoint-hysteresis (" +
          (setpointC - CONFIG.hysteresisC) +
          ")"
      );
    }
  } else if (CONFIG.mode === "heating") {
    if (!relayOn && tempC <= setpointC) {
      setRelay(true, tempC, "heating threshold reached (setpoint " + setpointC + ")");
    } else if (relayOn && tempC >= setpointC + CONFIG.hysteresisC) {
      setRelay(
        false,
        tempC,
        "heated above setpoint+hysteresis (" +
          (setpointC + CONFIG.hysteresisC) +
          ")"
      );
    }
  } else {
    print("ERROR: Unknown mode:", CONFIG.mode);
  }
}

if (CONFIG.hysteresisC <= 0) {
  print("ERROR: hysteresisC must be > 0");
} else {
  print("Temperature relay control started with config:", JSON.stringify(CONFIG));
  evaluate();
  Timer.set(CONFIG.checkEveryMs, true, evaluate);
}
