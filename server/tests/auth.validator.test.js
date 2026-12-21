// Phase 2B: checks every rule of the Code0-generated auth validators.
const { registerSchema, loginSchema } = require('../src/validators/auth.validator');

const validRegister = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

// Returns the list of fields that failed, or [] when valid.
const failedFields = (schema, input) => {
  const result = schema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
};

describe('registerSchema', () => {
  it('accepts a lead registration without inviteCode', () => {
    expect(failedFields(registerSchema, validRegister)).toEqual([]);
  });

  it('trims the name and trims + lowercases the email', () => {
    const data = registerSchema.parse({
      ...validRegister,
      name: '  Asha  ',
      email: '  Asha@Example.COM ',
    });
    expect(data.name).toBe('Asha');
    expect(data.email).toBe('asha@example.com');
  });

  it('treats an empty or blank inviteCode from a form as "not provided"', () => {
    expect(registerSchema.parse({ ...validRegister, inviteCode: '' }).inviteCode).toBeUndefined();
    expect(
      registerSchema.parse({ ...validRegister, inviteCode: '   ' }).inviteCode
    ).toBeUndefined();
  });

  it('normalises a lowercase invite code with spaces to the stored format', () => {
    const data = registerSchema.parse({ ...validRegister, inviteCode: ' k7qm-2xpa ' });
    expect(data.inviteCode).toBe('K7QM-2XPA');
  });

  it('rejects invite codes in the wrong format or with look-alike characters', () => {
    expect(failedFields(registerSchema, { ...validRegister, inviteCode: 'K7QM2XPA' })).toEqual([
      'inviteCode',
    ]);
    expect(failedFields(registerSchema, { ...validRegister, inviteCode: 'K0QM-2XPA' })).toEqual([
      'inviteCode',
    ]);
  });

  it('drops a "role" field so users cannot choose their own role', () => {
    const data = registerSchema.parse({ ...validRegister, role: 'lead' });
    expect(data).not.toHaveProperty('role');
  });

  it('rejects short names, bad emails and short passwords with field-level errors', () => {
    const fields = failedFields(registerSchema, { name: 'A', email: 'nope', password: 'short' });
    expect(fields.sort()).toEqual(['email', 'name', 'password']);
  });

  it('accepts a 72-byte password and rejects one over 72 bytes (bcrypt limit is in bytes)', () => {
    expect(failedFields(registerSchema, { ...validRegister, password: 'a'.repeat(72) })).toEqual(
      []
    );
    expect(failedFields(registerSchema, { ...validRegister, password: 'a'.repeat(73) })).toEqual([
      'password',
    ]);
    // 30 characters but 120 bytes: "😀" is 4 bytes in UTF-8.
    expect(failedFields(registerSchema, { ...validRegister, password: '😀'.repeat(30) })).toEqual([
      'password',
    ]);
  });

  it('reports missing required fields', () => {
    expect(failedFields(registerSchema, {}).sort()).toEqual(['email', 'name', 'password']);
  });
});

describe('loginSchema', () => {
  it('accepts valid credentials and normalises the email', () => {
    const data = loginSchema.parse({ email: ' Asha@Example.com ', password: 'x' });
    expect(data.email).toBe('asha@example.com');
  });

  it('rejects an empty or whitespace-only password', () => {
    expect(failedFields(loginSchema, { email: 'a@b.com', password: '' })).toEqual(['password']);
    expect(failedFields(loginSchema, { email: 'a@b.com', password: '   ' })).toEqual(['password']);
  });

  it('does not apply the 8-character rule on login', () => {
    expect(failedFields(loginSchema, { email: 'a@b.com', password: 'short' })).toEqual([]);
  });
});
