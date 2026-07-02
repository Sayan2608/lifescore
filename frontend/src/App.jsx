import { useState, useEffect, useRef } from "react";
import { createPublicClient, createWalletClient, custom, http, formatUnits, parseUnits } from "viem";

const CONTRACT_ADDRESS = "0x16a5b39678ec8c7381129e16343eba5cebc18467";
const LENDING_ADDRESS = "0xce6bf11954eb77c2bf25a62dc45a41c5fd8f1c37";
const APP_URL = "https://frontend-black-mu-81.vercel.app";

const CONTRACT_ABI = [
  { "inputs": [], "name": "register", "outputs": [], "stateMutability": "nonpayable", "type": "function" },
  { "inputs": [{"name": "user", "type": "address"}], "name": "getScore", "outputs": [{"name": "", "type": "uint256"}], "stateMutability": "view", "type": "function" },
  { "inputs": [{"name": "user", "type": "address"}], "name": "isRegistered", "outputs": [{"name": "", "type": "bool"}], "stateMutability": "view", "type": "function" },
  { "inputs": [{"name": "receiver", "type": "address"}], "name": "vouchFor", "outputs": [], "stateMutability": "nonpayable", "type": "function" },
  { "inputs": [{"name": "user", "type": "address"}], "name": "getVouchers", "outputs": [{"name": "", "type": "address[]"}], "stateMutability": "view", "type": "function" }
];

const LENDING_ABI = [
  { "inputs": [], "name": "deposit", "outputs": [], "stateMutability": "payable", "type": "function" },
  { "inputs": [{"name": "amount", "type": "uint256"}], "name": "withdraw", "outputs": [], "stateMutability": "nonpayable", "type": "function" },
  { "inputs": [{"name": "amount", "type": "uint256"}], "name": "takeLoan", "outputs": [], "stateMutability": "nonpayable", "type": "function" },
  { "inputs": [], "name": "repayLoan", "outputs": [], "stateMutability": "payable", "type": "function" },
  { "inputs": [{"name": "user", "type": "address"}], "name": "getLoanLimit", "outputs": [{"name": "", "type": "uint256"}], "stateMutability": "view", "type": "function" },
  { "inputs": [], "name": "getPoolBalance", "outputs": [{"name": "", "type": "uint256"}], "stateMutability": "view", "type": "function" },
  { "inputs": [{"name": "user", "type": "address"}], "name": "deposits", "outputs": [{"name": "", "type": "uint256"}], "stateMutability": "view", "type": "function" },
  { "inputs": [{"name": "user", "type": "address"}], "name": "getLoanDetails", "outputs": [{"name": "amount", "type": "uint256"}, {"name": "dueDate", "type": "uint256"}, {"name": "active", "type": "bool"}, {"name": "repaid", "type": "bool"}, {"name": "repayAmount", "type": "uint256"}], "stateMutability": "view", "type": "function" }
];

const arcTestnet = {
  id: 5042002,
  name: "Arc Testnet",
  network: "arc-testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 6 },
  rpcUrls: { default: { http: ["https://rpc.testnet.arc.network"] }, public: { http: ["https://rpc.testnet.arc.network"] } },
};

const publicClient = createPublicClient({ chain: arcTestnet, transport: http("https://rpc.testnet.arc.network") });

function calculateScore(txCount, balance) {
  let score = 50;
  if (txCount >= 1) score += 50;
  if (txCount >= 5) score += 50;
  if (txCount >= 10) score += 75;
  if (txCount >= 20) score += 100;
  if (txCount >= 50) score += 150;
  const b = parseFloat(balance);
  if (b >= 1) score += 50;
  if (b >= 10) score += 75;
  if (b >= 100) score += 100;
  if (b >= 1000) score += 150;
  return score > 1000 ? 1000 : score;
}

function getTierFromScore(score) {
  if (score >= 950) return "Elite";
  if (score >= 850) return "Excellent";
  if (score >= 750) return "Trusted";
  if (score >= 600) return "Good";
  if (score >= 400) return "Basic";
  return "Beginner";
}

// ANIMATED LOGO
function Logo({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <defs>
        <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#00f5a0" />
          <stop offset="100%" stopColor="#00d4ff" />
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <polygon
        points="50,5 95,27.5 95,72.5 50,95 5,72.5 5,27.5"
        fill="none"
        stroke="url(#logoGrad)"
        strokeWidth="4"
        filter="url(#glow)"
      />
      <polygon
        points="50,20 80,35 80,65 50,80 20,65 20,35"
        fill="url(#logoGrad)"
        opacity="0.15"
      />
      <text x="50" y="58" textAnchor="middle" fill="url(#logoGrad)" fontSize="28" fontWeight="900" fontFamily="monospace">L</text>
    </svg>
  );
}

// ANIMATED SCORE RING
function ScoreRing({ score, size = 220 }) {
  const scoreColor = score >= 800 ? "#00f5a0" : score >= 600 ? "#ffd166" : score >= 400 ? "#00d4ff" : "#ef4444";
  const glowColor = score >= 800 ? "#00f5a0" : score >= 600 ? "#ffd166" : score >= 400 ? "#00d4ff" : "#ef4444";
  const r = size / 2 - 20;
  const circ = 2 * Math.PI * r;
  const dash = circ * (score / 1000);
  const cx = size / 2;
  const tier = getTierFromScore(score);

  return (
    <div style={{ position: "relative", width: size, height: size, margin: "0 auto" }}>
      <svg width={size} height={size}>
        <defs>
          <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={scoreColor} />
            <stop offset="100%" stopColor={scoreColor + "88"} />
          </linearGradient>
          <filter id="ringGlow">
            <feGaussianBlur stdDeviation="4" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {/* Background ring */}
        <circle cx={cx} cy={cx} r={r} fill="none" stroke="#1a1a2e" strokeWidth="12" />
        {/* Score ring */}
        <circle
          cx={cx} cy={cx} r={r} fill="none"
          stroke={scoreColor} strokeWidth="12"
          strokeDasharray={`${dash} ${circ}`}
          strokeLinecap="round"
          transform={`rotate(-90 ${cx} ${cx})`}
          filter="url(#ringGlow)"
          style={{ transition: "stroke-dasharray 1.5s ease" }}
        />
        {/* Inner decorative ring */}
        <circle cx={cx} cy={cx} r={r - 20} fill="none" stroke={scoreColor + "11"} strokeWidth="1" />
      </svg>
      <div style={{
        position: "absolute", top: "50%", left: "50%",
        transform: "translate(-50%,-50%)", textAlign: "center"
      }}>
        <div style={{
          fontSize: size > 180 ? 52 : 36,
          fontWeight: 900,
          color: scoreColor,
          lineHeight: 1,
          fontFamily: "monospace",
          textShadow: `0 0 20px ${glowColor}44`,
        }}>{score}</div>
        <div style={{ fontSize: 10, color: "#555", letterSpacing: 4, marginTop: 4 }}>LIFESCORE</div>
        <div style={{
          marginTop: 8,
          fontSize: 11,
          color: scoreColor,
          fontWeight: 700,
          letterSpacing: 2,
          background: scoreColor + "11",
          padding: "2px 10px",
          borderRadius: 20,
          border: `1px solid ${scoreColor}33`,
        }}>{tier.toUpperCase()}</div>
      </div>
    </div>
  );
}

// STAT CARD
function StatCard({ label, value, color, icon }) {
  return (
    <div style={{
      background: "linear-gradient(135deg, #0d0d1a, #111)",
      border: `1px solid ${color}22`,
      borderRadius: 16,
      padding: "16px 12px",
      textAlign: "center",
      position: "relative",
      overflow: "hidden",
    }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 2,
        background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
      }} />
      <div style={{ fontSize: 22, marginBottom: 4 }}>{icon}</div>
      <div style={{ fontSize: 20, fontWeight: 900, color, fontFamily: "monospace" }}>{value}</div>
      <div style={{ fontSize: 9, color: "#444", letterSpacing: 2, marginTop: 4 }}>{label}</div>
    </div>
  );
}

// GLASS CARD
function GlassCard({ children, style = {} }) {
  return (
    <div style={{
      background: "linear-gradient(135deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))",
      border: "1px solid rgba(255,255,255,0.06)",
      borderRadius: 20,
      padding: 24,
      backdropFilter: "blur(10px)",
      position: "relative",
      overflow: "hidden",
      ...style,
    }}>
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0, height: 1,
        background: "linear-gradient(90deg, transparent, rgba(0,245,160,0.3), transparent)",
      }} />
      {children}
    </div>
  );
}

// PUBLIC PROFILE
function PublicProfile({ address }) {
  const [score, setScore] = useState(0);
  const [tier, setTier] = useState("Beginner");
  const [txCount, setTxCount] = useState(0);
  const [balance, setBalance] = useState("0");
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => { loadProfile(); }, [address]);

  async function loadProfile() {
    setLoading(true);
    try {
      const count = await publicClient.getTransactionCount({ address });
      setTxCount(count);
      const rawBalance = await publicClient.getBalance({ address });
      const formattedBalance = formatUnits(rawBalance, 6);
      setBalance(formattedBalance);
      const realScore = calculateScore(count, formattedBalance);
      setScore(realScore);
      setTier(getTierFromScore(realScore));
      try {
        const v = await publicClient.readContract({ address: CONTRACT_ADDRESS, abi: CONTRACT_ABI, functionName: "getVouchers", args: [address] });
        setVouchers(v);
      } catch (e) {}
    } catch (err) { console.error(err); }
    setLoading(false);
  }

  const scoreColor = score >= 800 ? "#00f5a0" : score >= 600 ? "#ffd166" : score >= 400 ? "#00d4ff" : "#ef4444";

  return (
    <div style={{ minHeight: "100vh", background: "#050510", color: "#e0e0e0", fontFamily: "monospace" }}>
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 20% 50%, #00f5a008 0%, transparent 50%), radial-gradient(ellipse at 80% 20%, #00d4ff08 0%, transparent 50%)",
        pointerEvents: "none"
      }} />
      <div style={{ background: "rgba(10,10,24,0.9)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(255,255,255,0.05)", padding: "16px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, zIndex: 50 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Logo size={32} />
          <span style={{ fontSize: 18, fontWeight: 900, color: "#fff", letterSpacing: 2 }}>
            LIFE<span style={{ background: "linear-gradient(90deg, #00f5a0, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SCORE</span>
          </span>
        </div>
        <button onClick={() => window.location.hash = ""} style={{ background: "linear-gradient(135deg, #00f5a0, #00d4ff)", border: "none", color: "#000", padding: "8px 20px", borderRadius: 10, cursor: "pointer", fontSize: 12, fontWeight: 900, letterSpacing: 1 }}>
          GET MY SCORE →
        </button>
      </div>

      <div style={{ padding: 24, maxWidth: 500, margin: "0 auto", position: "relative" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "80px 0" }}>
            <div style={{ color: "#00f5a0", letterSpacing: 3, fontSize: 12, animation: "pulse 1.5s infinite" }}>LOADING FROM ARC BLOCKCHAIN...</div>
          </div>
        ) : (
          <GlassCard style={{ textAlign: "center", marginTop: 20 }}>
            <div style={{ fontSize: 11, color: "#555", letterSpacing: 3, marginBottom: 20 }}>PUBLIC PROFILE</div>
            <div style={{ fontSize: 12, color: "#333", marginBottom: 24, fontFamily: "monospace" }}>
              {address.slice(0, 6)}...{address.slice(-6)}
            </div>
            <ScoreRing score={score} size={200} />
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, margin: "24px 0" }}>
              <StatCard label="TXNS" value={txCount} color="#00f5a0" icon="⚡" />
              <StatCard label="USDC" value={parseFloat(balance).toFixed(1)} color="#ffd166" icon="💰" />
              <StatCard label="VOUCHES" value={vouchers.length} color="#00d4ff" icon="🤝" />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button
                onClick={() => { window.open("https://twitter.com/intent/tweet?text=" + encodeURIComponent("My LifeScore on Arc is " + score + "/1000! " + APP_URL + "/#/" + address + " #LifeScore #Arc #Web3"), "_blank"); }}
                style={{ flex: 1, padding: 12, background: "linear-gradient(135deg, #1d9bf0, #0d6efd)", border: "none", borderRadius: 12, color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                𝕏 SHARE
              </button>
              <button
                onClick={() => { navigator.clipboard.writeText(APP_URL + "/#/" + address); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                style={{ flex: 1, padding: 12, background: copied ? "#00f5a022" : "rgba(255,255,255,0.05)", border: "1px solid " + (copied ? "#00f5a0" : "rgba(255,255,255,0.1)"), borderRadius: 12, color: copied ? "#00f5a0" : "#888", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                {copied ? "✓ COPIED" : "🔗 COPY"}
              </button>
            </div>
          </GlassCard>
        )}
      </div>
      <style>{`@keyframes pulse { 0%,100%{opacity:0.5} 50%{opacity:1} }`}</style>
    </div>
  );
}

// MAIN APP
export default function App() {
  const [tab, setTab] = useState("dashboard");
  const [connected, setConnected] = useState(false);
  const [wallet, setWallet] = useState("");
  const [score, setScore] = useState(0);
  const [tier, setTier] = useState("Beginner");
  const [loading, setLoading] = useState(false);
  const [scoreLoading, setScoreLoading] = useState(false);
  const [aiAnalysis, setAiAnalysis] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [showAI, setShowAI] = useState(false);
  const [checkWallet, setCheckWallet] = useState("");
  const [scamResult, setScamResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [txCount, setTxCount] = useState(0);
  const [balance, setBalance] = useState("0");
  const [vouchers, setVouchers] = useState([]);
  const [vouchAddress, setVouchAddress] = useState("");
  const [vouching, setVouching] = useState(false);
  const [vouchMsg, setVouchMsg] = useState("");
  const [registered, setRegistered] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [copied, setCopied] = useState(false);
  const [profileAddress, setProfileAddress] = useState(null);
  const [loanLimit, setLoanLimit] = useState("0");
  const [poolBalance, setPoolBalance] = useState("0");
  const [myDeposit, setMyDeposit] = useState("0");
  const [loanDetails, setLoanDetails] = useState(null);
  const [depositAmount, setDepositAmount] = useState("");
  const [loanAmount, setLoanAmount] = useState("");
  const [lendingMsg, setLendingMsg] = useState("");
  const [lendingLoading, setLendingLoading] = useState(false);

  useEffect(() => {
    function checkHash() {
      const hash = window.location.hash;
      if (hash && hash.startsWith("#/0x")) setProfileAddress(hash.slice(2));
      else setProfileAddress(null);
    }
    checkHash();
    window.addEventListener("hashchange", checkHash);
    return () => window.removeEventListener("hashchange", checkHash);
  }, []);

  if (profileAddress) return <PublicProfile address={profileAddress} />;

  const scoreColor = score >= 800 ? "#00f5a0" : score >= 600 ? "#ffd166" : score >= 400 ? "#00d4ff" : "#ef4444";

  const unlocks = [
    { label: "Basic Profile", need: 0, unlocked: true, icon: "👤" },
    { label: "Vouch Requests", need: 400, unlocked: score >= 400, icon: "🤝" },
    { label: "Micro Loans $100", need: 400, unlocked: score >= 400, icon: "💵" },
    { label: "Verified Badge", need: 600, unlocked: score >= 600, icon: "✅" },
    { label: "Loans up to $500", need: 600, unlocked: score >= 600, icon: "💰" },
    { label: "No-collateral Escrow", need: 750, unlocked: score >= 750, icon: "🔐" },
    { label: "Enterprise Contracts", need: 850, unlocked: score >= 850, icon: "🏢" },
    { label: "Elite Status", need: 950, unlocked: score >= 950, icon: "👑" },
  ];

  async function connectWallet() {
    try {
      if (!window.ethereum) { alert("Please install MetaMask!"); return; }
      setLoading(true);
      const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
      const address = accounts[0];
      setWallet(address);
      setConnected(true);
      setLoading(false);
      await loadRealScore(address);
      await loadVouchers(address);
      await checkRegistered(address);
      await loadLendingData(address);
    } catch (err) { console.error(err); setLoading(false); }
  }

  async function checkRegistered(address) {
    try {
      const result = await publicClient.readContract({ address: CONTRACT_ADDRESS, abi: CONTRACT_ABI, functionName: "isRegistered", args: [address] });
      setRegistered(result);
    } catch (err) { console.error(err); }
  }

  async function registerUser() {
    setRegistering(true);
    setVouchMsg("");
    try {
      const walletClient = createWalletClient({ chain: arcTestnet, transport: custom(window.ethereum) });
      const [address] = await walletClient.getAddresses();
      const hash = await walletClient.writeContract({ address: CONTRACT_ADDRESS, abi: CONTRACT_ABI, functionName: "register", account: address });
      setVouchMsg("Registering on Arc blockchain...");
      await publicClient.waitForTransactionReceipt({ hash });
      setRegistered(true);
      setVouchMsg("✅ Registered successfully!");
      await loadRealScore(address);
    } catch (err) { setVouchMsg("❌ " + err.message.slice(0, 100)); }
    setRegistering(false);
  }

  async function loadRealScore(address) {
    setScoreLoading(true);
    try {
      const count = await publicClient.getTransactionCount({ address });
      setTxCount(count);
      const rawBalance = await publicClient.getBalance({ address });
      const formattedBalance = formatUnits(rawBalance, 6);
      setBalance(formattedBalance);
      const realScore = calculateScore(count, formattedBalance);
      setScore(realScore);
      setTier(getTierFromScore(realScore));
    } catch (err) { setScore(50); setTier("Beginner"); }
    setScoreLoading(false);
  }

  async function loadVouchers(address) {
    try {
      const result = await publicClient.readContract({ address: CONTRACT_ADDRESS, abi: CONTRACT_ABI, functionName: "getVouchers", args: [address] });
      setVouchers(result);
    } catch (err) { console.error(err); }
  }

  async function loadLendingData(address) {
    try {
      const limit = await publicClient.readContract({ address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "getLoanLimit", args: [address] });
      setLoanLimit(formatUnits(limit, 6));
      const pool = await publicClient.readContract({ address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "getPoolBalance" });
      setPoolBalance(formatUnits(pool, 18));
      const dep = await publicClient.readContract({ address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "deposits", args: [address] });
      setMyDeposit(formatUnits(dep, 18));
      const loan = await publicClient.readContract({ address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "getLoanDetails", args: [address] });
      setLoanDetails(loan);
    } catch (err) { console.error("Lending error:", err); }
  }

  async function depositToPool() {
    if (!depositAmount || parseFloat(depositAmount) <= 0) return;
    setLendingLoading(true);
    setLendingMsg("");
    try {
      const walletClient = createWalletClient({ chain: arcTestnet, transport: custom(window.ethereum) });
      const [address] = await walletClient.getAddresses();
      const hash = await walletClient.writeContract({
        address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "deposit",
        account: address, value: parseUnits(depositAmount, 18),
      });
      setLendingMsg("⏳ Depositing...");
      await publicClient.waitForTransactionReceipt({ hash });
      setLendingMsg("✅ Deposited " + depositAmount + " USDC!");
      setDepositAmount("");
      await loadLendingData(address);
    } catch (err) { setLendingMsg("❌ " + err.message.slice(0, 100)); }
    setLendingLoading(false);
  }

  async function takeLoanNow() {
    if (!loanAmount || parseFloat(loanAmount) <= 0) return;
    setLendingLoading(true);
    setLendingMsg("");
    try {
      const walletClient = createWalletClient({ chain: arcTestnet, transport: custom(window.ethereum) });
      const [address] = await walletClient.getAddresses();
      const hash = await walletClient.writeContract({
        address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "takeLoan",
        account: address, args: [parseUnits(loanAmount, 6)],
      });
      setLendingMsg("⏳ Processing loan...");
      await publicClient.waitForTransactionReceipt({ hash });
      setLendingMsg("✅ Loan approved!");
      setLoanAmount("");
      await loadLendingData(address);
    } catch (err) { setLendingMsg("❌ " + err.message.slice(0, 100)); }
    setLendingLoading(false);
  }

  async function repayLoanNow() {
    if (!loanDetails) return;
    setLendingLoading(true);
    setLendingMsg("");
    try {
      const walletClient = createWalletClient({ chain: arcTestnet, transport: custom(window.ethereum) });
      const [address] = await walletClient.getAddresses();
      const hash = await walletClient.writeContract({
        address: LENDING_ADDRESS, abi: LENDING_ABI, functionName: "repayLoan",
        account: address, value: loanDetails[4],
      });
      setLendingMsg("⏳ Repaying...");
      await publicClient.waitForTransactionReceipt({ hash });
      setLendingMsg("✅ Loan repaid! Score boosted!");
      await loadLendingData(address);
    } catch (err) { setLendingMsg("❌ " + err.message.slice(0, 100)); }
    setLendingLoading(false);
  }

  async function vouchForWallet() {
    if (!vouchAddress.trim()) return;
    setVouching(true);
    setVouchMsg("");
    try {
      const walletClient = createWalletClient({ chain: arcTestnet, transport: custom(window.ethereum) });
      const [address] = await walletClient.getAddresses();
      const hash = await walletClient.writeContract({ address: CONTRACT_ADDRESS, abi: CONTRACT_ABI, functionName: "vouchFor", account: address, args: [vouchAddress] });
      setVouchMsg("⏳ Vouching on Arc...");
      await publicClient.waitForTransactionReceipt({ hash });
      setVouchMsg("✅ Vouched! +20 points given!");
      setVouchAddress("");
      await loadVouchers(wallet);
    } catch (err) { setVouchMsg("❌ " + err.message.slice(0, 100)); }
    setVouching(false);
  }

  async function getAIAnalysis() {
    setShowAI(true);
    setAiLoading(true);
    setAiAnalysis("");
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + import.meta.env.VITE_GROQ_API_KEY },
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          messages: [{ role: "user", content: "You are a friendly Web3 financial advisor for LifeScore on Arc blockchain. Score: " + score + "/1000, Tier: " + tier + ", Txns: " + txCount + ", Balance: " + balance + " USDC, Vouchers: " + vouchers.length + ". Give a 4-5 sentence friendly analysis: score meaning, strength, improvement tip, next unlock. Conversational, no bullets." }],
          max_tokens: 250,
        }),
      });
      const data = await res.json();
      setAiAnalysis(data.error ? "Error: " + data.error.message : data.choices[0].message.content);
    } catch (err) { setAiAnalysis("Could not connect: " + err.message); }
    setAiLoading(false);
  }

  async function checkScam() {
    if (!checkWallet.trim()) return;
    setChecking(true);
    setScamResult(null);
    try {
      const count = await publicClient.getTransactionCount({ address: checkWallet });
      const safe = count > 5;
      setScamResult({ safe, txCount: count, score: safe ? Math.min(count * 10 + 200, 900) : Math.min(count * 5, 200), flags: safe ? [] : ["Low transaction history — new or inactive wallet"] });
    } catch (err) { setScamResult({ safe: false, txCount: 0, score: 0, flags: ["Invalid address or network error"] }); }
    setChecking(false);
  }

  const tabs = ["dashboard", "history", "loans", "vouch", "scam-check", "unlocks"];

  return (
    <div style={{ minHeight: "100vh", background: "#050510", color: "#e0e0e0", fontFamily: "monospace" }}>
      {/* Ambient background */}
      <div style={{
        position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
        background: "radial-gradient(ellipse at 10% 50%, #00f5a006 0%, transparent 60%), radial-gradient(ellipse at 90% 10%, #00d4ff06 0%, transparent 60%), radial-gradient(ellipse at 50% 90%, #8b5cf606 0%, transparent 60%)",
        pointerEvents: "none", zIndex: 0,
      }} />

      {/* HEADER */}
      <div style={{
        background: "rgba(5,5,16,0.85)", backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.05)",
        padding: "14px 24px", display: "flex", justifyContent: "space-between",
        alignItems: "center", position: "sticky", top: 0, zIndex: 50,
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <Logo size={36} />
          <div>
            <div style={{ fontSize: 18, fontWeight: 900, color: "#fff", letterSpacing: 2, lineHeight: 1 }}>
              LIFE<span style={{ background: "linear-gradient(90deg, #00f5a0, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SCORE</span>
            </div>
            <div style={{ fontSize: 9, color: "#333", letterSpacing: 3 }}>BUILT ON ARC BLOCKCHAIN</div>
          </div>
        </div>
        <button
          onClick={connectWallet}
          style={{
            background: connected
              ? "rgba(0,245,160,0.08)"
              : "linear-gradient(135deg, #00f5a0, #00d4ff)",
            border: connected ? "1px solid rgba(0,245,160,0.2)" : "none",
            color: connected ? "#00f5a0" : "#000",
            padding: "8px 18px", borderRadius: 10, cursor: "pointer",
            fontSize: 11, fontWeight: 700, letterSpacing: 1,
            boxShadow: connected ? "none" : "0 0 20px rgba(0,245,160,0.3)",
          }}
        >
          {loading ? "CONNECTING..." : connected
            ? "⬡ " + wallet.slice(0, 6) + "..." + wallet.slice(-4)
            : "CONNECT WALLET"}
        </button>
      </div>

      {/* NAV */}
      <div style={{
        display: "flex", gap: 2, padding: "10px 20px",
        borderBottom: "1px solid rgba(255,255,255,0.04)",
        background: "rgba(5,5,16,0.7)", backdropFilter: "blur(10px)",
        overflowX: "auto", position: "sticky", top: 65, zIndex: 40,
      }}>
        {tabs.map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "7px 14px", borderRadius: 8, border: "none",
            cursor: "pointer", fontSize: 10, fontWeight: 700,
            letterSpacing: 1, whiteSpace: "nowrap",
            background: tab === t ? "linear-gradient(135deg, #00f5a0, #00d4ff)" : "transparent",
            color: tab === t ? "#000" : "#444",
            transition: "all 0.2s",
          }}>
            {t.replace("-", " ").toUpperCase()}
          </button>
        ))}
      </div>

      {/* MAIN */}
      <div style={{ padding: 20, maxWidth: 800, margin: "0 auto", position: "relative", zIndex: 1 }}>

        {/* NOT CONNECTED */}
        {!connected && (
          <div style={{ textAlign: "center", padding: "80px 20px" }}>
            <div style={{ marginBottom: 32 }}>
              <Logo size={80} />
            </div>
            <div style={{
              fontSize: 32, fontWeight: 900, color: "#fff",
              marginBottom: 8, letterSpacing: 2,
            }}>
              LIFE<span style={{ background: "linear-gradient(90deg, #00f5a0, #00d4ff)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>SCORE</span>
            </div>
            <div style={{ fontSize: 13, color: "#555", marginBottom: 8, letterSpacing: 2 }}>
              WEB3 REPUTATION PROTOCOL
            </div>
            <div style={{ fontSize: 13, color: "#333", marginBottom: 40, lineHeight: 2 }}>
              Your onchain reputation score • Built on Arc blockchain<br />
              Earn trust • Unlock loans • Share your score
            </div>
            <button onClick={connectWallet} style={{
              background: "linear-gradient(135deg, #00f5a0, #00d4ff)",
              border: "none", color: "#000", padding: "16px 40px",
              borderRadius: 14, cursor: "pointer", fontSize: 14,
              fontWeight: 900, letterSpacing: 2,
              boxShadow: "0 0 40px rgba(0,245,160,0.3)",
            }}>
              CONNECT WALLET →
            </button>
            <div style={{ marginTop: 20, fontSize: 11, color: "#222", letterSpacing: 2 }}>
              POWERED BY ARC × GROQ AI
            </div>
          </div>
        )}

        {/* DASHBOARD */}
        {connected && tab === "dashboard" && (
          <>
            <GlassCard style={{ marginBottom: 16, textAlign: "center" }}>
              {scoreLoading ? (
                <div style={{ padding: "60px 0", color: "#00f5a0", letterSpacing: 3, fontSize: 11 }}>
                  READING FROM ARC BLOCKCHAIN...
                </div>
              ) : (
                <>
                  <ScoreRing score={score} size={220} />
                  <div style={{ display: "flex", gap: 10, marginTop: 20 }}>
                    <button
                      onClick={() => { window.open("https://twitter.com/intent/tweet?text=" + encodeURIComponent("My LifeScore on Arc is " + score + "/1000 (" + tier + ")! " + APP_URL + "/#/" + wallet + " #LifeScore #Arc"), "_blank"); }}
                      style={{ flex: 1, padding: 11, background: "linear-gradient(135deg, #1d9bf0, #0d6efd)", border: "none", borderRadius: 10, color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                      𝕏 SHARE
                    </button>
                    <button
                      onClick={() => { navigator.clipboard.writeText(APP_URL + "/#/" + wallet); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
                      style={{ flex: 1, padding: 11, background: copied ? "rgba(0,245,160,0.1)" : "rgba(255,255,255,0.05)", border: "1px solid " + (copied ? "#00f5a044" : "rgba(255,255,255,0.08)"), borderRadius: 10, color: copied ? "#00f5a0" : "#666", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                      {copied ? "✓ COPIED" : "🔗 PROFILE"}
                    </button>
                    <button
                      onClick={getAIAnalysis}
                      style={{ flex: 1, padding: 11, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", border: "none", borderRadius: 10, color: "#fff", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
                      🤖 AI
                    </button>
                  </div>
                </>
              )}
            </GlassCard>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              <StatCard label="TRANSACTIONS" value={txCount} color="#00f5a0" icon="⚡" />
              <StatCard label="USDC BALANCE" value={parseFloat(balance).toFixed(2)} color="#ffd166" icon="💰" />
              <StatCard label="VOUCHERS" value={vouchers.length} color="#00d4ff" icon="🤝" />
              <StatCard label="LOAN LIMIT" value={"$" + parseFloat(loanLimit).toFixed(0)} color="#8b5cf6" icon="🏦" />
            </div>

            <GlassCard>
              <div style={{ fontSize: 9, color: "#333", letterSpacing: 3, marginBottom: 8 }}>CONTRACT ON ARC</div>
              <div style={{ fontSize: 10, color: "#222", wordBreak: "break-all" }}>{CONTRACT_ADDRESS}</div>
            </GlassCard>
          </>
        )}

        {/* HISTORY */}
        {connected && tab === "history" && (
          <GlassCard>
            <div style={{ fontSize: 11, color: "#444", letterSpacing: 3, marginBottom: 20 }}>SCORE BREAKDOWN</div>
            {[
              { desc: "Base score", points: 50, icon: "🌱" },
              { desc: "Transactions (" + txCount + ")", points: Math.min(txCount * 10, 375), icon: "⚡" },
              { desc: "USDC balance", points: parseFloat(balance) >= 10 ? 75 : parseFloat(balance) >= 1 ? 50 : 0, icon: "💰" },
              { desc: "Vouchers (" + vouchers.length + ")", points: vouchers.length * 20, icon: "🤝" },
            ].map((h, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <span style={{ fontSize: 18 }}>{h.icon}</span>
                  <span style={{ fontSize: 13, color: "#888" }}>{h.desc}</span>
                </div>
                <div style={{ color: "#00f5a0", fontWeight: 900, fontSize: 15 }}>+{h.points}</div>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", padding: "16px 0 0", marginTop: 8 }}>
              <div style={{ color: "#fff", fontWeight: 900, fontSize: 14 }}>TOTAL LIFESCORE</div>
              <div style={{ color: scoreColor, fontWeight: 900, fontSize: 24 }}>{score}</div>
            </div>
          </GlassCard>
        )}

        {/* LOANS */}
        {connected && tab === "loans" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16 }}>
              <StatCard label="POOL BALANCE" value={"$" + parseFloat(poolBalance).toFixed(4)} color="#00f5a0" icon="🏦" />
              <StatCard label="YOUR LIMIT" value={"$" + parseFloat(loanLimit).toFixed(0)} color="#8b5cf6" icon="💳" />
            </div>

            <GlassCard style={{ marginBottom: 16, border: "1px solid rgba(0,245,160,0.08)" }}>
              <div style={{ fontSize: 12, color: "#00f5a0", marginBottom: 4, fontWeight: 700 }}>💰 DEPOSIT & EARN 5%</div>
              <div style={{ fontSize: 11, color: "#444", marginBottom: 14 }}>Your deposit: {parseFloat(myDeposit).toFixed(4)} USDC</div>
              <input value={depositAmount} onChange={(e) => setDepositAmount(e.target.value)} placeholder="Amount in USDC" type="number"
                style={{ width: "100%", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "11px 14px", color: "#fff", fontSize: 13, boxSizing: "border-box", marginBottom: 10, outline: "none" }} />
              <button onClick={depositToPool} disabled={lendingLoading}
                style={{ width: "100%", padding: 12, background: "linear-gradient(135deg, #00f5a0, #00d4ff)", border: "none", borderRadius: 10, color: "#000", fontSize: 12, fontWeight: 900, cursor: "pointer", marginBottom: 8 }}>
                {lendingLoading ? "PROCESSING..." : "DEPOSIT USDC →"}
              </button>
              {parseFloat(myDeposit) > 0 && (
                <button onClick={async () => {
                  setLendingLoading(true);
                  setLendingMsg("");
                  try {
                    const walletClient = createWalletClient({ chain: arcTestnet, transport: custom(window.ethereum) });
                    const [address] = await walletClient.getAddresses();
                    const hash = await walletClient.writeContract({
                      address: LENDING_ADDRESS, abi: LENDING_ABI,
                      functionName: "withdraw", account: address,
                      args: [parseUnits(myDeposit, 18)],
                    });
                    setLendingMsg("⏳ Withdrawing...");
                    await publicClient.waitForTransactionReceipt({ hash });
                    setLendingMsg("✅ Withdrawn " + myDeposit + " USDC!");
                    await loadLendingData(address);
                  } catch (err) { setLendingMsg("❌ " + err.message.slice(0, 100)); }
                  setLendingLoading(false);
                }} disabled={lendingLoading}
                  style={{ width: "100%", padding: 12, background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 10, color: "#ef4444", fontSize: 12, fontWeight: 900, cursor: "pointer" }}>
                  {lendingLoading ? "PROCESSING..." : "WITHDRAW " + parseFloat(myDeposit).toFixed(4) + " USDC →"}
                </button>
              )}
            </GlassCard>

            <GlassCard style={{ marginBottom: 16, border: "1px solid rgba(139,92,246,0.08)" }}>
              <div style={{ fontSize: 12, color: "#8b5cf6", marginBottom: 4, fontWeight: 700 }}>🏦 BORROW USDC</div>
              {loanDetails && loanDetails[2] ? (
                <div>
                  <div style={{ fontSize: 12, color: "#666", marginBottom: 12, lineHeight: 1.8 }}>
                    Active: {formatUnits(loanDetails[0], 6)} USDC<br />
                    Repay: {formatUnits(loanDetails[4], 6)} USDC (5% interest)
                  </div>
                  <button onClick={repayLoanNow} disabled={lendingLoading}
                    style={{ width: "100%", padding: 12, background: "linear-gradient(135deg, #ef4444, #f97316)", border: "none", borderRadius: 10, color: "#fff", fontSize: 12, fontWeight: 900, cursor: "pointer" }}>
                    {lendingLoading ? "PROCESSING..." : "REPAY LOAN →"}
                  </button>
                </div>
              ) : (
                <>
                  <div style={{ fontSize: 11, color: "#444", marginBottom: 14 }}>Max: ${parseFloat(loanLimit).toFixed(0)} USDC • 5% interest • 30 days</div>
                  <input value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="Amount to borrow" type="number"
                    style={{ width: "100%", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "11px 14px", color: "#fff", fontSize: 13, boxSizing: "border-box", marginBottom: 10, outline: "none" }} />
                  <button onClick={takeLoanNow} disabled={lendingLoading || parseFloat(loanLimit) === 0}
                    style={{ width: "100%", padding: 12, background: parseFloat(loanLimit) > 0 ? "linear-gradient(135deg, #8b5cf6, #6366f1)" : "#1a1a2e", border: "none", borderRadius: 10, color: "#fff", fontSize: 12, fontWeight: 900, cursor: parseFloat(loanLimit) > 0 ? "pointer" : "not-allowed" }}>
                    {lendingLoading ? "PROCESSING..." : parseFloat(loanLimit) === 0 ? "SCORE TOO LOW" : "TAKE LOAN →"}
                  </button>
                </>
              )}
            </GlassCard>

            {lendingMsg && (
              <div style={{ padding: 14, background: lendingMsg.includes("❌") ? "rgba(239,68,68,0.1)" : "rgba(0,245,160,0.1)", border: "1px solid " + (lendingMsg.includes("❌") ? "rgba(239,68,68,0.2)" : "rgba(0,245,160,0.2)"), borderRadius: 12, fontSize: 12, color: lendingMsg.includes("❌") ? "#ef4444" : "#00f5a0", wordBreak: "break-all" }}>
                {lendingMsg}
              </div>
            )}
          </div>
        )}

        {/* VOUCH */}
        {connected && tab === "vouch" && (
          <GlassCard>
            <div style={{ fontSize: 11, color: "#444", letterSpacing: 3, marginBottom: 20 }}>🤝 SOCIAL VOUCHING</div>
            {!registered ? (
              <div style={{ background: "rgba(255,209,102,0.05)", border: "1px solid rgba(255,209,102,0.15)", borderRadius: 14, padding: 16, marginBottom: 20 }}>
                <div style={{ fontSize: 13, color: "#ffd166", marginBottom: 6, fontWeight: 700 }}>REGISTER ON LIFESCORE</div>
                <div style={{ fontSize: 11, color: "#555", marginBottom: 14 }}>Register your wallet on Arc to enable vouching and onchain scoring.</div>
                <button onClick={registerUser} disabled={registering}
                  style={{ width: "100%", padding: 12, background: "linear-gradient(135deg, #ffd166, #f97316)", border: "none", borderRadius: 10, color: "#000", fontSize: 12, fontWeight: 900, cursor: "pointer" }}>
                  {registering ? "REGISTERING..." : "REGISTER NOW (FREE) →"}
                </button>
              </div>
            ) : (
              <div style={{ background: "rgba(0,245,160,0.05)", border: "1px solid rgba(0,245,160,0.15)", borderRadius: 10, padding: 10, marginBottom: 20, fontSize: 11, color: "#00f5a0", textAlign: "center" }}>
                ✅ REGISTERED ON ARC BLOCKCHAIN
              </div>
            )}
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 11, color: "#444", letterSpacing: 2, marginBottom: 12 }}>VOUCH FOR SOMEONE (+20 pts)</div>
              <input value={vouchAddress} onChange={(e) => setVouchAddress(e.target.value)} placeholder="0x... wallet address"
                style={{ width: "100%", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "12px 14px", color: "#fff", fontSize: 13, boxSizing: "border-box", outline: "none" }} />
              <button onClick={vouchForWallet} disabled={vouching}
                style={{ width: "100%", marginTop: 10, padding: 12, background: "linear-gradient(135deg, #6366f1, #8b5cf6)", border: "none", borderRadius: 10, color: "#fff", fontSize: 12, fontWeight: 900, cursor: "pointer" }}>
                {vouching ? "VOUCHING..." : "VOUCH ON BLOCKCHAIN →"}
              </button>
              {vouchMsg && <div style={{ marginTop: 10, padding: 10, background: "rgba(255,255,255,0.03)", borderRadius: 8, fontSize: 11, color: vouchMsg.includes("❌") ? "#ef4444" : "#00f5a0" }}>{vouchMsg}</div>}
            </div>
            <div style={{ fontSize: 11, color: "#444", letterSpacing: 2, marginBottom: 12 }}>MY VOUCHERS ({vouchers.length})</div>
            {vouchers.length === 0 ? (
              <div style={{ textAlign: "center", padding: "20px 0", color: "#222", fontSize: 12 }}>No vouchers yet. Share your profile to get vouched!</div>
            ) : vouchers.map((v, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                <span style={{ fontSize: 12, color: "#666" }}>{v.slice(0, 10)}...{v.slice(-8)}</span>
                <span style={{ color: "#00f5a0", fontSize: 11 }}>+20 pts</span>
              </div>
            ))}
          </GlassCard>
        )}

        {/* SCAM CHECK */}
        {connected && tab === "scam-check" && (
          <GlassCard>
            <div style={{ fontSize: 11, color: "#444", letterSpacing: 3, marginBottom: 8 }}>🔍 WALLET SCANNER</div>
            <div style={{ fontSize: 12, color: "#333", marginBottom: 20, lineHeight: 1.8 }}>Check any wallet's trust score on Arc blockchain before interacting.</div>
            <input value={checkWallet} onChange={(e) => setCheckWallet(e.target.value)} placeholder="0x... wallet or contract address"
              style={{ width: "100%", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 10, padding: "12px 14px", color: "#fff", fontSize: 13, boxSizing: "border-box", outline: "none" }} />
            <button onClick={checkScam} disabled={checking}
              style={{ width: "100%", marginTop: 10, padding: 13, background: "linear-gradient(135deg, #ef4444, #f97316)", border: "none", borderRadius: 10, color: "#fff", fontSize: 12, fontWeight: 900, cursor: "pointer", boxShadow: "0 0 20px rgba(239,68,68,0.2)" }}>
              {checking ? "SCANNING ARC BLOCKCHAIN..." : "⚠ SCAN WALLET"}
            </button>
            {scamResult && (
              <div style={{ marginTop: 16, padding: 20, borderRadius: 14, background: scamResult.safe ? "rgba(0,245,160,0.05)" : "rgba(239,68,68,0.05)", border: "1px solid " + (scamResult.safe ? "rgba(0,245,160,0.15)" : "rgba(239,68,68,0.15)") }}>
                <div style={{ fontSize: 16, fontWeight: 900, color: scamResult.safe ? "#00f5a0" : "#ef4444", marginBottom: 10 }}>
                  {scamResult.safe ? "✅ WALLET LOOKS SAFE" : "⚠️ PROCEED WITH CAUTION"}
                </div>
                <div style={{ fontSize: 12, color: "#666", marginBottom: 6 }}>Transactions on Arc: <span style={{ color: "#fff", fontWeight: 700 }}>{scamResult.txCount}</span></div>
                <div style={{ fontSize: 12, color: "#666" }}>Trust Score: <span style={{ color: scamResult.safe ? "#00f5a0" : "#ef4444", fontWeight: 700 }}>{scamResult.score}/1000</span></div>
                {scamResult.flags.map((f, i) => <div key={i} style={{ fontSize: 11, color: "#ef4444", marginTop: 8 }}>⚠ {f}</div>)}
              </div>
            )}
          </GlassCard>
        )}

        {/* UNLOCKS */}
        {connected && tab === "unlocks" && (
          <GlassCard>
            <div style={{ fontSize: 11, color: "#444", letterSpacing: 3, marginBottom: 6 }}>🏆 SCORE UNLOCKS</div>
            <div style={{ fontSize: 12, color: "#333", marginBottom: 20 }}>
              Current: <span style={{ color: scoreColor, fontWeight: 900, fontSize: 16 }}>{score}</span>/1000
            </div>
            {unlocks.map((u, i) => (
              <div key={i} style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "14px 0", borderBottom: "1px solid rgba(255,255,255,0.04)",
                opacity: u.unlocked ? 1 : 0.35,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 18 }}>{u.icon}</span>
                  <span style={{ fontSize: 13, color: u.unlocked ? "#ccc" : "#444" }}>{u.label}</span>
                </div>
                {u.unlocked
                  ? <span style={{ color: "#00f5a0", fontSize: 11, fontWeight: 700 }}>UNLOCKED ✓</span>
                  : <span style={{ fontSize: 10, color: "#333", background: "rgba(255,255,255,0.03)", padding: "2px 8px", borderRadius: 6 }}>NEED {u.need}</span>
                }
              </div>
            ))}
          </GlassCard>
        )}
      </div>

      {/* AI MODAL */}
      {showAI && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", backdropFilter: "blur(10px)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 20 }}>
          <div style={{ background: "#0a0a18", border: "1px solid rgba(0,245,160,0.15)", borderRadius: 24, padding: 32, maxWidth: 520, width: "100%", boxShadow: "0 0 60px rgba(0,245,160,0.08)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 20 }}>🤖</span>
                <span style={{ color: "#00f5a0", fontWeight: 900, letterSpacing: 2, fontSize: 12 }}>GROQ AI ANALYSIS</span>
              </div>
              <button onClick={() => setShowAI(false)} style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)", color: "#666", borderRadius: 8, padding: "5px 14px", cursor: "pointer", fontSize: 12 }}>✕</button>
            </div>
            {aiLoading ? (
              <div style={{ textAlign: "center", padding: "50px 0" }}>
                <div style={{ color: "#00f5a0", letterSpacing: 3, fontSize: 11, animation: "pulse 1.5s infinite" }}>ANALYZING YOUR LIFESCORE...</div>
              </div>
            ) : (
              <div style={{ color: "#aaa", lineHeight: 2, fontSize: 14, borderLeft: "2px solid rgba(0,245,160,0.2)", paddingLeft: 16 }}>
                {aiAnalysis}
              </div>
            )}
            <div style={{ marginTop: 20, fontSize: 10, color: "#222", textAlign: "center", letterSpacing: 2 }}>
              POWERED BY GROQ × LLAMA 3.1 × ARC BLOCKCHAIN
            </div>
          </div>
        </div>
      )}

      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }
        button { transition: all 0.2s ease; }
        button:hover { opacity: 0.85; transform: translateY(-1px); }
        button:active { transform: scale(0.98); }
        input { transition: border-color 0.2s; }
        input:focus { border-color: rgba(0,245,160,0.3) !important; }
        @keyframes pulse { 0%,100%{opacity:0.4} 50%{opacity:1} }
        ::-webkit-scrollbar { width: 3px; height: 3px; }
        ::-webkit-scrollbar-track { background: #050510; }
        ::-webkit-scrollbar-thumb { background: #1a1a2e; border-radius: 2px; }
        @media (max-width: 600px) {
          button { font-size: 10px !important; }
        }
      `}</style>
    </div>
  );
}
