const {
  generateKeyPairSync, // 导入生成密钥对的同步函数
  createSign,         // 导入创建签名对象的函数
  createVerify,       // 导入创建验证对象的函数
} = require('node:crypto'); // 从 Node.js 内置的 crypto 模块中解构出所需的工具

const { privateKey, publicKey } = generateKeyPairSync('ec', { // 使用 EC (椭圆曲线) 算法同步生成密钥对
  namedCurve: 'sect239k1', // 指定使用的椭圆曲线名称为 'sect239k1'
});

const nickname = 'joffrey';

const optionalCharacters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

let prefixNonce = '';
let lastNonceIndex = optionalCharacters.length - 1;

const getNonce = () => {
    lastNonceIndex++
    if (lastNonceIndex >= optionalCharacters.length) {
      lastNonceIndex = 0;
    }
    return prefixNonce + optionalCharacters[lastNonceIndex];
}

let signature = '';
let nonce = '';
while (true) {
  nonce = getNonce();
  const sign = createSign('SHA256'); // 创建一个使用 SHA256 哈希算法的签名实例
  sign.write(nickname + nonce); // 向签名实例中写入需要被签名的数据
  sign.end(); // 结束数据写入
  signature = sign.sign(privateKey, 'hex'); // 使用私钥对数据进行签名，并将结果输出为十六进制字符串

  // Prints: true // 验证成功时会在控制台打印 true
  if (signature.startsWith('0000')) {
    console.log('nonce', nonce);
    console.log('signature', signature);
    break;
  }
}

const verify = createVerify('SHA256'); // 创建一个使用 SHA256 哈希算法的验证实例
verify.write(nickname + nonce); // 向验证实例中写入待验证的数据（应与签名时一致）
verify.end(); // 结束数据写入
console.log(verify.verify(publicKey, signature, 'hex')); // 使用公钥验证签名是否有效，并打印结果
