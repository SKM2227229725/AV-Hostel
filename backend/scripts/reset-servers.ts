import { execSync } from "child_process";

console.log("Checking active processes on port 3000 and 5000...");

function killPort(port: number) {
  try {
    const output = execSync(`netstat -ano | findstr :${port}`).toString();
    const lines = output.trim().split("\n");
    const pids = new Set<string>();
    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      const pid = parts[parts.length - 1];
      if (pid && pid !== "0" && !isNaN(Number(pid))) {
        pids.add(pid);
      }
    }
    for (const pid of pids) {
      console.log(`Killing PID ${pid} on port ${port}...`);
      try {
        execSync(`taskkill /F /PID ${pid}`);
      } catch (e: any) {
        console.log(`Could not kill ${pid}: ${e.message}`);
      }
    }
  } catch {
    console.log(`No active processes found on port ${port}.`);
  }
}

killPort(3000);
killPort(5000);
killPort(5001);
console.log("Ports 3000, 5000, and 5001 cleared!");
