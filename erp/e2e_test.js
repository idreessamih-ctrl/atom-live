import pg from 'pg';
import jwt from 'jsonwebtoken';
import http from 'http';

const { Pool } = pg;

const pool = new Pool({
  connectionString: 'postgresql://atomuser:atompwd@127.0.0.1:5434/atomdb',
});

// Helper to make HTTP requests
function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        try {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: data ? JSON.parse(data) : null,
            rawBody: data
          });
        } catch (e) {
          resolve({
            statusCode: res.statusCode,
            headers: res.headers,
            body: null,
            rawBody: data
          });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (postData) {
      req.write(JSON.stringify(postData));
    }
    req.end();
  });
}

async function test() {
  console.log('============================================================');
  console.log('STARTING E2E QUALITY ASSESSMENT & TESTING - PROJECT NEXUS ERP');
  console.log('============================================================\n');

  // 1. Check health endpoint
  console.log('Test 1: GET /health (Public Health Check)');
  try {
    const res = await makeRequest({
      host: 'localhost',
      port: 3000,
      path: '/health',
      method: 'GET'
    });
    
    console.log(`  - Status Code: ${res.statusCode}`);
    console.log(`  - Response: ${JSON.stringify(res.body)}`);
    if (res.statusCode === 200 && res.body?.status === 'ok') {
      console.log('  ✅ SUCCESS: Health endpoint returned 200 OK and healthy status.\n');
    } else {
      console.log('  ❌ FAILED: Health endpoint returned unexpected response.\n');
    }
  } catch (err) {
    console.error('  ❌ FAILED: Health check failed:', err.message, '\n');
  }

  // 2. Fetch admin user from seeded database
  console.log('Test 2: Database Query & Admin JWT Token Generation');
  let token = null;
  try {
    const userRes = await pool.query('SELECT * FROM users WHERE username = $1', ['admin']);
    if (userRes.rows.length === 0) {
      console.log('  ❌ FAILED: Admin user not found in database.');
      await pool.end();
      return;
    }
    const adminUser = userRes.rows[0];
    console.log(`  - Seeded Admin User Found: ${adminUser.username} (${adminUser.email})`);
    
    // Generate valid jwt
    const jwtSecret = 'nexus-erp-jwt-secret-key-2024';
    const payload = {
      userId: adminUser.user_id,
      companyId: adminUser.company_id,
      email: adminUser.email,
      username: adminUser.username,
      roleId: adminUser.role_id,
      permissions: [
        'users.create', 'users.read', 'users.update', 'users.delete',
        'employees.create', 'employees.read', 'employees.update'
      ]
    };
    
    token = jwt.sign(payload, jwtSecret, { expiresIn: '24h' });
    console.log('  - Signed JWT Token for Admin User.');
    console.log('  ✅ SUCCESS: Token generated.\n');
  } catch (err) {
    console.error('  ❌ FAILED: Database query / JWT token generation failed:', err.message, '\n');
    await pool.end();
    return;
  }

  // 3. Test unprotected /api/users request (Authentication check)
  console.log('Test 3: GET /api/users (Without Authorization Header)');
  try {
    const res = await makeRequest({
      host: 'localhost',
      port: 3000,
      path: '/api/users',
      method: 'GET'
    });
    
    console.log(`  - Status Code: ${res.statusCode}`);
    console.log(`  - Response: ${JSON.stringify(res.body)}`);
    if (res.statusCode === 401 && res.body?.success === false) {
      console.log('  ✅ SUCCESS: Server correctly blocked unauthorized access (401 Unauthorized).\n');
    } else {
      console.log('  ❌ FAILED: Server allowed access or returned wrong status.\n');
    }
  } catch (err) {
    console.error('  ❌ FAILED: Unauthorized request test failed:', err.message, '\n');
  }

  // 4. Test request with invalid token
  console.log('Test 4: GET /api/users (With Malformed/Invalid Token)');
  try {
    const res = await makeRequest({
      host: 'localhost',
      port: 3000,
      path: '/api/users',
      method: 'GET',
      headers: {
        'Authorization': 'Bearer invalid-token-string'
      }
    });
    
    console.log(`  - Status Code: ${res.statusCode}`);
    console.log(`  - Response: ${JSON.stringify(res.body)}`);
    if (res.statusCode === 401 && res.body?.error?.code === 'INVALID_TOKEN') {
      console.log('  ✅ SUCCESS: Server correctly rejected invalid token (401 Unauthorized).\n');
    } else {
      console.log('  ❌ FAILED: Server returned wrong status or error.\n');
    }
  } catch (err) {
    console.error('  ❌ FAILED: Invalid token test failed:', err.message, '\n');
  }

  // 5. Test protected /api/users request with valid token
  console.log('Test 5: GET /api/users (With Valid Admin Token)');
  try {
    const res = await makeRequest({
      host: 'localhost',
      port: 3000,
      path: '/api/users',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log(`  - Status Code: ${res.statusCode}`);
    console.log(`  - Response: ${JSON.stringify(res.body)}`);
    if (res.statusCode === 200 && res.body?.success === true && Array.isArray(res.body.data)) {
      console.log('  ✅ SUCCESS: Server successfully authenticated admin and returned the user list.');
      console.log(`  - Retrieved ${res.body.data.length} users.`);
      console.log(`  - First User: ${res.body.data[0].username} (${res.body.data[0].email})\n`);
    } else {
      console.log('  ❌ FAILED: Server failed to authenticate or returned unexpected data.\n');
    }
  } catch (err) {
    console.error('  ❌ FAILED: Valid token test failed:', err.message, '\n');
  }

  // 6. Test GET /api/users/:id
  console.log('Test 6: GET /api/users/:id (Retrieve Single User by ID)');
  try {
    const usersRes = await makeRequest({
      host: 'localhost',
      port: 3000,
      path: '/api/users',
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    const userId = usersRes.body.data[0].userId;
    const res = await makeRequest({
      host: 'localhost',
      port: 3000,
      path: `/api/users/${userId}`,
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log(`  - Status Code: ${res.statusCode}`);
    console.log(`  - Response: ${JSON.stringify(res.body)}`);
    if (res.statusCode === 200 && res.body?.success === true && res.body.data.userId === userId) {
      console.log('  ✅ SUCCESS: Server successfully retrieved user details by ID.\n');
    } else {
      console.log('  ❌ FAILED: Server returned wrong status or mismatched user ID.\n');
    }
  } catch (err) {
    console.error('  ❌ FAILED: Single user retrieve failed:', err.message, '\n');
  }

  console.log('============================================================');
  console.log('E2E TESTING COMPLETE');
  console.log('============================================================');
  await pool.end();
}

test().catch(console.error);
