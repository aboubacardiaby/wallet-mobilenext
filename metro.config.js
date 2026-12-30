// @ts-check
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

const existingBlockList = config.resolver.blockList
  ? (Array.isArray(config.resolver.blockList)
      ? config.resolver.blockList
      : [config.resolver.blockList])
  : []

// Ignore transient Visual Studio solution cache folders so Metro does not try
// to watch paths that may be created/deleted while the dev server is running.
config.resolver.blockList = [
  /[\/\\]\.vs[\/\\]/,
  ...existingBlockList,
]

// @stripe/stripe-react-native has no web support, so web builds use a stand-in.
const defaultResolveRequest = config.resolver.resolveRequest
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && moduleName === '@stripe/stripe-react-native') {
    return { type: 'sourceFile', filePath: path.join(__dirname, 'src/shims/stripe.web.js') }
  }
  return (defaultResolveRequest || context.resolveRequest)(context, moduleName, platform)
}

module.exports = config
