function corsHeaders() {
  const origin = process.env.SITE_URL || '*'
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization'
  }
}
exports.preflight = (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers: corsHeaders(), body: '' }
  }
  return null
}
exports.wrap = (fn) => async (event, context) => {
  const pre = exports.preflight(event)
  if (pre) return pre
  try {
    const res = await fn(event, context)
    res.headers = { ...(res.headers||{}), ...corsHeaders() }
    return res
  } catch (err) {
    return { statusCode: 500, headers: corsHeaders(), body: typeof err?.message === 'string' ? err.message : 'Server Error' }
  }
}
