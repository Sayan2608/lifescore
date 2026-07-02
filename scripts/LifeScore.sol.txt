// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// ============================================
// LifeScore — Web3 Reputation Protocol
// Built on Arc Blockchain
// ============================================

contract LifeScore {

    // ----------------------------------------
    // OWNER
    // ----------------------------------------
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    // ----------------------------------------
    // SCORE STORAGE
    // every wallet has a score 0-1000
    // ----------------------------------------
    mapping(address => uint256) public scores;
    mapping(address => uint256) public lastUpdated;
    mapping(address => bool) public isRegistered;

    // ----------------------------------------
    // SCORE HISTORY
    // every event that changed the score
    // ----------------------------------------
    struct ScoreEvent {
        string description;
        int256 points;
        uint256 timestamp;
        string eventType;
    }

    mapping(address => ScoreEvent[]) public scoreHistory;

    // ----------------------------------------
    // VOUCHING SYSTEM
    // trusted wallets vouch for each other
    // ----------------------------------------
    mapping(address => address[]) public myVouchers;
    mapping(address => mapping(address => bool)) public hasVouched;

    // ----------------------------------------
    // SCORE TIERS
    // what each score level unlocks
    // ----------------------------------------
    // 0-399   = Beginner
    // 400-599 = Basic
    // 600-749 = Good
    // 750-849 = Trusted
    // 850-949 = Excellent
    // 950-999 = Elite

    // ----------------------------------------
    // EVENTS
    // tells the frontend what happened
    // ----------------------------------------
    event ScoreUpdated(address indexed user, uint256 newScore, int256 change);
    event UserRegistered(address indexed user, uint256 timestamp);
    event VouchGiven(address indexed voucher, address indexed receiver);
    event VouchRemoved(address indexed voucher, address indexed receiver);

    // ----------------------------------------
    // REGISTER
    // new user joins LifeScore
    // ----------------------------------------
    function register() public {
        require(!isRegistered[msg.sender], "Already registered");
        
        isRegistered[msg.sender] = true;
        scores[msg.sender] = 100; // starting score
        lastUpdated[msg.sender] = block.timestamp;

        // record first event
        scoreHistory[msg.sender].push(ScoreEvent({
            description: "Joined LifeScore",
            points: 100,
            timestamp: block.timestamp,
            eventType: "registration"
        }));

        emit UserRegistered(msg.sender, block.timestamp);
        emit ScoreUpdated(msg.sender, 100, 100);
    }

    // ----------------------------------------
    // GET SCORE
    // read anyone's score
    // ----------------------------------------
    function getScore(address user) public view returns (uint256) {
        return scores[user];
    }

    // ----------------------------------------
    // GET TIER
    // what tier is this score?
    // ----------------------------------------
    function getTier(address user) public view returns (string memory) {
        uint256 score = scores[user];
        
        if (score >= 950) return "Elite";
        if (score >= 850) return "Excellent";
        if (score >= 750) return "Trusted";
        if (score >= 600) return "Good";
        if (score >= 400) return "Basic";
        return "Beginner";
    }

    // ----------------------------------------
    // GET LOAN LIMIT
    // max loan based on score
    // ----------------------------------------
    function getLoanLimit(address user) public view returns (uint256) {
        uint256 score = scores[user];

        if (score >= 950) return 50000; // $50,000
        if (score >= 850) return 10000; // $10,000
        if (score >= 750) return 2000;  // $2,000
        if (score >= 600) return 500;   // $500
        if (score >= 400) return 100;   // $100
        return 0;                        // no loans yet
    }

    // ----------------------------------------
    // ADD SCORE
    // owner adds points for good behavior
    // ----------------------------------------
    function addScore(
        address user,
        uint256 points,
        string memory description,
        string memory eventType
    ) public onlyOwner {
        require(isRegistered[user], "User not registered");
        require(points > 0, "Points must be positive");

        uint256 oldScore = scores[user];
        uint256 newScore = oldScore + points;
        
        // cap at 1000
        if (newScore > 1000) newScore = 1000;
        
        scores[user] = newScore;
        lastUpdated[user] = block.timestamp;

        scoreHistory[user].push(ScoreEvent({
            description: description,
            points: int256(points),
            timestamp: block.timestamp,
            eventType: eventType
        }));

        emit ScoreUpdated(user, newScore, int256(points));
    }

    // ----------------------------------------
    // SUBTRACT SCORE
    // owner removes points for bad behavior
    // ----------------------------------------
    function subtractScore(
        address user,
        uint256 points,
        string memory description,
        string memory eventType
    ) public onlyOwner {
        require(isRegistered[user], "User not registered");
        require(points > 0, "Points must be positive");

        uint256 oldScore = scores[user];
        uint256 newScore;

        // prevent going below 0
        if (points >= oldScore) {
            newScore = 0;
        } else {
            newScore = oldScore - points;
        }

        scores[user] = newScore;
        lastUpdated[user] = block.timestamp;

        scoreHistory[user].push(ScoreEvent({
            description: description,
            points: -int256(points),
            timestamp: block.timestamp,
            eventType: eventType
        }));

        emit ScoreUpdated(user, newScore, -int256(points));
    }

    // ----------------------------------------
    // VOUCH FOR SOMEONE
    // trust someone = boost their score
    // ----------------------------------------
    function vouchFor(address receiver) public {
        require(isRegistered[msg.sender], "You must be registered");
        require(isRegistered[receiver], "Receiver must be registered");
        require(msg.sender != receiver, "Cannot vouch for yourself");
        require(!hasVouched[msg.sender][receiver], "Already vouched");
        require(scores[msg.sender] >= 600, "Need score 600+ to vouch");

        hasVouched[msg.sender][receiver] = true;
        myVouchers[receiver].push(msg.sender);

        // boost receiver score by 20 points
        uint256 newScore = scores[receiver] + 20;
        if (newScore > 1000) newScore = 1000;
        scores[receiver] = newScore;

        scoreHistory[receiver].push(ScoreEvent({
            description: "Vouched by trusted wallet",
            points: 20,
            timestamp: block.timestamp,
            eventType: "vouch"
        }));

        emit VouchGiven(msg.sender, receiver);
        emit ScoreUpdated(receiver, newScore, 20);
    }

    // ----------------------------------------
    // REMOVE VOUCH
    // take back your vouch
    // ----------------------------------------
    function removeVouch(address receiver) public {
        require(hasVouched[msg.sender][receiver], "Have not vouched");

        hasVouched[msg.sender][receiver] = false;

        // remove from vouchers list
        address[] storage vouchers = myVouchers[receiver];
        for (uint i = 0; i < vouchers.length; i++) {
            if (vouchers[i] == msg.sender) {
                vouchers[i] = vouchers[vouchers.length - 1];
                vouchers.pop();
                break;
            }
        }

        // penalty for both parties
        if (scores[receiver] >= 20) scores[receiver] -= 20;
        if (scores[msg.sender] >= 10) scores[msg.sender] -= 10;

        emit VouchRemoved(msg.sender, receiver);
    }

    // ----------------------------------------
    // GET HISTORY
    // read score history for any wallet
    // ----------------------------------------
    function getHistory(address user) 
        public 
        view 
        returns (ScoreEvent[] memory) 
    {
        return scoreHistory[user];
    }

    // ----------------------------------------
    // GET VOUCHERS
    // who vouched for this wallet?
    // ----------------------------------------
    function getVouchers(address user)
        public
        view
        returns (address[] memory)
    {
        return myVouchers[user];
    }

    // ----------------------------------------
    // GET VOUCHER COUNT
    // how many vouches does this wallet have?
    // ----------------------------------------
    function getVoucherCount(address user) 
        public 
        view 
        returns (uint256) 
    {
        return myVouchers[user].length;
    }

    // ----------------------------------------
    // CHECK UNLOCK
    // does this wallet have access to feature?
    // ----------------------------------------
    function canAccessLoans(address user) public view returns (bool) {
        return scores[user] >= 400;
    }

    function canVouch(address user) public view returns (bool) {
        return scores[user] >= 600;
    }

    function canAccessEscrow(address user) public view returns (bool) {
        return scores[user] >= 750;
    }

    function isElite(address user) public view returns (bool) {
        return scores[user] >= 950;
    }
}
