
const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

const {
  app,
  identifyDeveloper,
  isAllowedModel
} = require('./index');

// 1. OpenAI model identification
test('identifies OpenAI models', () => {
  assert.equal(identifyDeveloper('gpt-4o'), 'OpenAI');
});

// 2. Google model identification
test('identifies Google models', () => {
  assert.equal(identifyDeveloper('gemini-2.5-pro'), 'Google');
});

// 3. Anthropic model identification
test('identifies Anthropic models', () => {
  assert.equal(identifyDeveloper('claude-3-opus'), 'Anthropic');
});

// 4. DeepSeek model identification
test('identifies DeepSeek models', () => {
  assert.equal(identifyDeveloper('deepseek-chat'), 'DeepSeek');
});

// 5. Unknown developer
test('returns Other for unknown developers', () => {
  assert.equal(identifyDeveloper('unknown-model'), 'Other');
});

// 6. Valid chat model pricing
test('allows valid chat model pricing', () => {
  assert.equal(
    isAllowedModel('gpt-4o', {
      mode: 'chat',
      input_cost_per_token: 0.00001,
      output_cost_per_token: 0.00002
    }),
    true
  );
});

// 7. Valid completion model pricing
test('allows valid completion model pricing', () => {
  assert.equal(
    isAllowedModel('test-model', {
      mode: 'completion',
      input_cost_per_token: 0.00001,
      output_cost_per_token: 0.00002
    }),
    true
  );
});

// 8. Rejects unsupported model mode
test('rejects unsupported model modes', () => {
  assert.equal(
    isAllowedModel('audio-model', {
      mode: 'audio',
      input_cost_per_token: 0.00001,
      output_cost_per_token: 0.00002
    }),
    false
  );
});

// 9. Rejects audio-enabled models
test('rejects audio-enabled models', () => {
  assert.equal(
    isAllowedModel('audio-model', {
      mode: 'chat',
      supports_audio_input: true,
      input_cost_per_token: 0.00001,
      output_cost_per_token: 0.00002
    }),
    false
  );
});

// 10. Rejects missing pricing
test('rejects models with missing prices', () => {
  assert.equal(
    isAllowedModel('test-model', {
      mode: 'chat',
      input_cost_per_token: 0.00001
    }),
    false
  );
});

// 11. Rejects negative pricing
test('rejects negative pricing', () => {
  assert.equal(
    isAllowedModel('test-model', {
      mode: 'chat',
      input_cost_per_token: -0.00001,
      output_cost_per_token: 0.00002
    }),
    false
  );
});

// 12. Rejects models with both prices zero
test('rejects models with zero input and output prices', () => {
  assert.equal(
    isAllowedModel('free-model', {
      mode: 'chat',
      input_cost_per_token: 0,
      output_cost_per_token: 0
    }),
    false
  );
});

// 13. Health endpoint
test('health endpoint returns healthy status', async () => {
  const server = http.createServer(app);

  await new Promise(resolve => server.listen(0, resolve));

  try {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/`);
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(data.success, true);
    assert.equal(data.status, 'healthy');
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});

// 14. Unknown route
test('unknown route returns 404', async () => {
  const server = http.createServer(app);

  await new Promise(resolve => server.listen(0, resolve));

  try {
    const port = server.address().port;
    const response = await fetch(`http://127.0.0.1:${port}/unknown-route`);
    const data = await response.json();

    assert.equal(response.status, 404);
    assert.equal(data.success, false);
    assert.equal(data.message, 'API route not found');
  } finally {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});
