// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

contract MultiSigWallet {
    address[] public owners;
    mapping(address => bool) public isOwner;
    uint256 public required;
    uint256 public transactionCount;
    struct Transaction {
        address to;
        uint256 value;
        bytes data;
        bool executed;
        uint256 numConfirmations;
    }
    Transaction[] public transactions;

    mapping(uint256 => mapping(address => bool)) public isConfirmed;

    error MultiSigWallet__NotOwner();
    error MultiSigWallet__TransactionDoesNotExist();
    error MultiSigWallet__TransactionAlreadyConfirmed();
    error MultiSigWallet__TransactionAlreadyExecuted();
    error MultiSigWallet__OwnersRequired();
    error MultiSigWallet__RequiredOwners();
    error MultiSigWallet__TransactionExecutionFailed();

    event Deposit(address indexed sender, uint256 amount);
    event TransactionSubmitted(uint256 indexed txIndex, address indexed to, uint256 value, bytes data);
    event TransactionConfirmed(uint256 indexed txIndex, address indexed owner);
    event TransactionExecuted(uint256 indexed txIndex);

    modifier onlyOwner() {
        require(isOwner[msg.sender], MultiSigWallet__NotOwner());
        _;
    }

    modifier transactionExists(uint256 _txIndex) {
        require(_txIndex < transactions.length, MultiSigWallet__TransactionDoesNotExist());
        _;
    }

    modifier notConfirmed(uint256 _txIndex) {
        require(!isConfirmed[_txIndex][msg.sender], MultiSigWallet__TransactionAlreadyConfirmed());
        _;
    }

    modifier notExecuted(uint256 _txIndex) {
        require(!transactions[_txIndex].executed, MultiSigWallet__TransactionAlreadyExecuted());
        _;
    }

    constructor(address[] memory _owners, uint256 _required) {
        require(_owners.length > 0, MultiSigWallet__OwnersRequired());
        require(_required > 0 && _required <= _owners.length, MultiSigWallet__RequiredOwners());

        for (uint256 i = 0; i < _owners.length; i++) {
            address owner = _owners[i];
            require(owner != address(0), "MultiSigWallet: owner is the zero address");
            require(!isOwner[owner], "MultiSigWallet: owner is already in the list");
            isOwner[owner] = true;
        }
        required = _required;
    }

    receive() external payable {
        emit Deposit(msg.sender, msg.value);
    }

    function submitTransaction(address _to, uint256 _value, bytes memory _data) public onlyOwner {
        transactions.push(Transaction({
            to: _to,
            value: _value,
            data: _data,
            executed: false,
            numConfirmations: 0
        }));

        emit TransactionSubmitted(transactionCount, _to, _value, _data);
    }

    function confirmTransaction(uint256 _txIndex) public onlyOwner transactionExists(_txIndex) notConfirmed(_txIndex) notExecuted(_txIndex) {
        isConfirmed[_txIndex][msg.sender] = true;
        transactions[_txIndex].numConfirmations++;
        emit TransactionConfirmed(_txIndex, msg.sender);
    }

    function executeTransaction(uint256 _txIndex) public onlyOwner transactionExists(_txIndex) notExecuted(_txIndex) {
        Transaction storage transaction = transactions[_txIndex];
        transaction.executed = true;
        (bool success, ) = transaction.to.call{value: transaction.value}(transaction.data);
        require(success, MultiSigWallet__TransactionExecutionFailed());
        emit TransactionExecuted(_txIndex);
    }

    function getTransaction(uint256 _txIndex) public view returns (address to, uint256 value, bytes memory data, bool executed, uint256 numConfirmations) {
        Transaction storage transaction = transactions[_txIndex];
        return (transaction.to, transaction.value, transaction.data, transaction.executed, transaction.numConfirmations);
    }

}
