// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

// ============================================
// LifeScore Lending Pool
// Built on Arc Blockchain
// ============================================

interface ILifeScore {
    function getScore(address user) external view returns (uint256);
    function isRegistered(address user) external view returns (bool);
    function addScore(address user, uint256 points, string memory description, string memory eventType) external;
    function subtractScore(address user, uint256 points, string memory description, string memory eventType) external;
}

contract LendingPool {

    // ----------------------------------------
    // OWNER & LIFESCORE CONTRACT
    // ----------------------------------------
    address public owner;
    address public lifeScoreContract;

    constructor(address _lifeScoreContract) {
        owner = msg.sender;
        lifeScoreContract = _lifeScoreContract;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    // ----------------------------------------
    // POOL STATS
    // ----------------------------------------
    uint256 public totalDeposited;
    uint256 public totalBorrowed;
    uint256 public interestRate = 5; // 5% interest

    // ----------------------------------------
    // LENDER DATA
    // ----------------------------------------
    mapping(address => uint256) public deposits;
    mapping(address => uint256) public depositTime;
    address[] public lenders;

    // ----------------------------------------
    // BORROWER DATA
    // ----------------------------------------
    struct Loan {
        uint256 amount;
        uint256 borrowed;
        uint256 dueDate;
        bool active;
        bool repaid;
    }

    mapping(address => Loan) public loans;
    address[] public borrowers;

    // ----------------------------------------
    // EVENTS
    // ----------------------------------------
    event Deposited(address indexed lender, uint256 amount);
    event Withdrawn(address indexed lender, uint256 amount);
    event LoanTaken(address indexed borrower, uint256 amount);
    event LoanRepaid(address indexed borrower, uint256 amount);

    // ----------------------------------------
    // GET LOAN LIMIT BY SCORE
    // ----------------------------------------
    function getLoanLimit(address user) public view returns (uint256) {
        ILifeScore ls = ILifeScore(lifeScoreContract);
        uint256 score = ls.getScore(user);
        if (score >= 950) return 50000 * 1e6; // $50,000 USDC
        if (score >= 850) return 10000 * 1e6; // $10,000 USDC
        if (score >= 750) return 2000 * 1e6;  // $2,000 USDC
        if (score >= 600) return 500 * 1e6;   // $500 USDC
        if (score >= 400) return 100 * 1e6;   // $100 USDC
        return 0;
    }

    // ----------------------------------------
    // DEPOSIT USDC INTO POOL
    // ----------------------------------------
    function deposit() public payable {
        require(msg.value > 0, "Must deposit something");
        if (deposits[msg.sender] == 0) {
            lenders.push(msg.sender);
        }
        deposits[msg.sender] += msg.value;
        depositTime[msg.sender] = block.timestamp;
        totalDeposited += msg.value;
        emit Deposited(msg.sender, msg.value);
    }

    // ----------------------------------------
    // WITHDRAW FROM POOL
    // ----------------------------------------
    function withdraw(uint256 amount) public {
        require(deposits[msg.sender] >= amount, "Insufficient deposit");
        deposits[msg.sender] -= amount;
        totalDeposited -= amount;
        payable(msg.sender).transfer(amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ----------------------------------------
    // TAKE A LOAN
    // ----------------------------------------
    function takeLoan(uint256 amount) public {
        ILifeScore ls = ILifeScore(lifeScoreContract);
        require(ls.isRegistered(msg.sender), "Must be registered on LifeScore");
        require(!loans[msg.sender].active, "Already have active loan");
        uint256 limit = getLoanLimit(msg.sender);
        require(limit > 0, "Score too low for loans");
        require(amount <= limit, "Amount exceeds your limit");
        require(address(this).balance >= amount, "Pool has insufficient funds");

        loans[msg.sender] = Loan({
            amount: amount,
            borrowed: amount,
            dueDate: block.timestamp + 30 days,
            active: true,
            repaid: false
        });

        borrowers.push(msg.sender);
        totalBorrowed += amount;
        payable(msg.sender).transfer(amount);
        emit LoanTaken(msg.sender, amount);
    }

    // ----------------------------------------
    // REPAY LOAN
    // ----------------------------------------
    function repayLoan() public payable {
        require(loans[msg.sender].active, "No active loan");
        uint256 repayAmount = loans[msg.sender].amount +
            (loans[msg.sender].amount * interestRate / 100);
        require(msg.value >= repayAmount, "Insufficient repayment");

        loans[msg.sender].active = false;
        loans[msg.sender].repaid = true;
        totalBorrowed -= loans[msg.sender].amount;

        // Refund excess
        if (msg.value > repayAmount) {
            payable(msg.sender).transfer(msg.value - repayAmount);
        }

        emit LoanRepaid(msg.sender, repayAmount);
    }

    // ----------------------------------------
    // VIEW FUNCTIONS
    // ----------------------------------------
    function getPoolBalance() public view returns (uint256) {
        return address(this).balance;
    }

    function getLoanDetails(address user) public view returns (
        uint256 amount,
        uint256 dueDate,
        bool active,
        bool repaid,
        uint256 repayAmount
    ) {
        Loan memory loan = loans[user];
        uint256 interest = loan.amount * interestRate / 100;
        return (
            loan.amount,
            loan.dueDate,
            loan.active,
            loan.repaid,
            loan.amount + interest
        );
    }

    function getTotalLenders() public view returns (uint256) {
        return lenders.length;
    }

    function getTotalBorrowers() public view returns (uint256) {
        return borrowers.length;
    }

    // ----------------------------------------
    // OWNER FUNCTIONS
    // ----------------------------------------
    function setInterestRate(uint256 rate) public onlyOwner {
        require(rate <= 20, "Max 20% interest");
        interestRate = rate;
    }

    function setLifeScoreContract(address _contract) public onlyOwner {
        lifeScoreContract = _contract;
    }
}
