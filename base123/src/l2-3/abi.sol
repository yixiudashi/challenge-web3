// SPDX-License-Identifier: MIT
pragma solidity ^0.8.3;

contract ABIEncoder {
    function encodeUint(uint256 value) public pure returns (bytes memory) {
      return abi.encode(value);
    }

    function encodeMultiple(
        uint num,
        string memory text
    ) public pure returns (bytes memory) {
      return abi.encode(num, text);
    }
}

contract ABIDecoder {
    function decodeUint(bytes memory data) public pure returns (uint) {
        return abi.decode(data, (uint));
    }

    function decodeMultiple(
        bytes memory data
    ) public pure returns (uint, string memory) {
        return abi.decode(data, (uint, string));
    }
}

contract DataStorage {
    string private data;

    function setData(string memory newData) public {
        data = newData;
    }

    function getData() public view returns (string memory) {
        return data;
    }
}

contract DataConsumer {
    address private dataStorageAddress;

    constructor(address _dataStorageAddress) {
        dataStorageAddress = _dataStorageAddress;
    }

    function getDataByABI() public returns (string memory) {
        bytes memory payload = abi.encodeWithSignature(
            "getData()"
        );
        (bool success, bytes memory data) = dataStorageAddress.call(payload);
        require(success, "call function failed");

        return abi.decode(data);
    }

    function setDataByABI1(string calldata newData) public returns (bool) {
        bytes memory payload = abi.encodeWithSignature(
            "setData(string)",
            newData
        );
        (bool success, ) = dataStorageAddress.call(payload);

        return success;
    }

    function setDataByABI2(string calldata newData) public returns (bool) {
        bytes4 selector = bytes4(keccak256("setData(string)"));
        bytes memory payload = abi.encodeWithSelector(
            selector,
            newData
        );

        (bool success, ) = dataStorageAddress.call(payload);

        return success;
    }

    function setDataByABI3(string calldata newData) public returns (bool) {
        bytes memory payload = abi.encodeCall(DataStorage.setData, (newData));

        (bool success, ) = dataStorageAddress.call(playload);
        return success;
    }
}
