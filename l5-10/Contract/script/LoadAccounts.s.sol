// SPDX-License-Identifier: UNLICENSED
pragma solidity ^0.8.13;

import "forge-std/Script.sol";

abstract contract LoadAccounts is Script {

  uint256[] public privateKeyList;
  address[] public addressList;

  function setUp() public virtual {
    loadAllAccounts();
    loadAllAccountsAddress();
  }

  // 加载所有账号私钥
  function loadAllAccounts() public {
    privateKeyList.push(vm.envUint("PRIVATE_KEY_0"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_1"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_2"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_3"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_4"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_5"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_6"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_7"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_8"));
    privateKeyList.push(vm.envUint("PRIVATE_KEY_9"));
  }

  // 加载所有账号地址
  function loadAllAccountsAddress() public {
    for (uint256 i = 0; i < privateKeyList.length; i++) {
      addressList.push(vm.addr(privateKeyList[i]));
    }
  }

  // 打印所有账号余额
  function printAllAccountsBalance() public view {
    for (uint256 i = 0; i < addressList.length; i++) {
      uint256 balance = addressList[i].balance;
      uint256 whole = balance / 1 ether;           // 整数部分
      uint256 decimal = (balance % 1 ether) / 1e14; // 小数部分（4位）

      console.log(
        string.concat(
          "Account ", vm.toString(i), " Balance: ",
          vm.toString(whole), ".",
          _padZeros(decimal, 18), " ETH"
        )
      );
    }
  }

  // 补零：确保小数部分有固定位数
  function _padZeros(uint256 num, uint256 digits) internal pure returns (string memory) {
    bytes memory result = bytes(vm.toString(num));
    if (result.length >= digits) return string(result);

    bytes memory padded = new bytes(digits);
    uint256 padding = digits - result.length;
    for (uint256 i = 0; i < padding; i++) {
      padded[i] = "0";
    }
    for (uint256 i = 0; i < result.length; i++) {
      padded[padding + i] = result[i];
    }
    return string(padded);
  }
}
