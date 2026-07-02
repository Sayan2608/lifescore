// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract LifeScore {

    // OWNER
    address public owner;

    constructor() {
        owner = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    // SCORE STORAGE
    mapping(address => uint256) public scores;
    mapping(address => uint256) public lastUpdated;
    mapping(address => bool) public isRegistered;

    // SCORE HISTORY
    struct ScoreEvent {
        string description;
        int256 points;
        uint256 timestamp;
        string eventType;
    }

    mapping(address => ScoreEvent[]) public scoreHistory;

    // VOUCHING
    mapping(address => address[]) public myVouchers;
    mapping(address => mapping(address => bool)) public hasVouched;

    // EVENTS
    event ScoreUpdated(address indexed user, uint256 newScore, int256 change);
    event UserRegistered(address indexed user, uint256 timestamp);
    event VouchGiven(address indexed voucher, address indexed receiver);
    event VouchRemoved(address indexed voucher, address indexed receiver);
    // REGISTER
    function register() public {
        require(!isRegistered[msg.sender], "Already registered");
        isRegistered[msg.sender] = true;
        scores[msg.sender] = 100;
        lastUpdated[msg.sender] = block.timestamp;
        scoreHistory[msg.sender].push(ScoreEvent({
            description: "Joined LifeScore",
            points: 100,
            timestamp: block.timestamp,
            eventType: "registration"
        }));
        emit UserRegistered(msg.sender, block.timestamp);
        emit ScoreUpdated(msg.sender, 100, 100);
    }

    // GET SCORE
    function getScore(address user) public view returns (uint256) {
        return scores[user];
    }

    // GET TIER
    function getTier(address user) public view returns (string memory) {
        uint256 score = scores[user];
        if (score >= 950) return "Elite";
        if (score >= 850) return "Excellent";
        if (score >= 750) return "Trusted";
        if (score >= 600) return "Good";
        if (score >= 400) return "Basic";
        return "Beginner";
    }

    // GET LOAN LIMIT
    function getLoanLimit(address user) public view returns (uint256) {
        uint256 score = scores[user];
        if (score >= 950) return 50000;
        if (score >= 850) return 10000;
        if (score >= 750) return 2000;
        if (score >= 600) return 500;
        if (score >= 400) return 100;
        return 0;
    }

    // ADD SCORE
    function addScore(
        address user,
        uint256 points,
        string memory description,
        string memory eventType
    ) public onlyOwner {
        require(isRegistered[user], "User not registered");
        require(points > 0, "Points must be positive");
        uint256 newScore = scores[user] + points;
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

    // SUBTRACT SCORE
    function subtractScore(
        address user,
        uint256 points,
        string memory description,
        string memory eventType
    ) public onlyOwner {
        require(isRegistered[user], "User not registered");
        require(points > 0, "Points must be positive");
        uint256 newScore;
        if (points >= scores[user]) {
            newScore = 0;
        } else {
            newScore = scores[user] - points;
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
// VOUCH FOR SOMEONE
    function vouchFor(address receiver) public {
        require(isRegistered[msg.sender], "You must be registered");
        require(isRegistered[receiver], "Receiver must be registered");
        require(msg.sender != receiver, "Cannot vouch for yourself");
        require(!hasVouched[msg.sender][receiver], "Already vouched");
        require(scores[msg.sender] >= 600, "Need score 600+ to vouch");
        hasVouched[msg.sender][receiver] = true;
        myVouchers[receiver].push(msg.sender);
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

    // REMOVE VOUCH
    function removeVouch(address receiver) public {
        require(hasVouched[msg.sender][receiver], "Have not vouched");
        hasVouched[msg.sender][receiver] = false;
        address[] storage vouchers = myVouchers[receiver];
        for (uint i = 0; i < vouchers.length; i++) {
            if (vouchers[i] == msg.sender) {
                vouchers[i] = vouchers[vouchers.length - 1];
                vouchers.pop();
                break;
            }
        }
        if (scores[receiver] >= 20) scores[receiver] -= 20;
        if (scores[msg.sender] >= 10) scores[msg.sender] -= 10;
        emit VouchRemoved(msg.sender, receiver);
    }

    // GET HISTORY
    function getHistory(address user)
        public
        view
        returns (ScoreEvent[] memory)
    {
        return scoreHistory[user];
    }

    // GET VOUCHERS
    function getVouchers(address user)
        public
        view
        returns (address[] memory)
    {
        return myVouchers[user];
    }

    // GET VOUCHER COUNT
    function getVoucherCount(address user)
        public
        view
        returns (uint256)
    {
        return myVouchers[user].length;
    }

    // CHECK UNLOCKS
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
