require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅ Connected to MongoDB\n');

    // Check if users already exist
    const existingCount = await User.countDocuments();
    if (existingCount > 0) {
      console.log(`⚠️  ${existingCount} users already exist. Skipping seed.`);
      console.log('   To re-seed, drop the users collection first.\n');
      
      const users = await User.find().select('-password');
      console.log('Existing users:');
      users.forEach(u => console.log(`  - ${u.username} (${u.role}) - ${u.email}`));
      
      await mongoose.disconnect();
      return;
    }

    // Create default users
    const users = [
      {
        username: 'admin',
        email: 'admin@evidence.gov',
        password: 'admin123',
        role: 'admin'
      },
      {
        username: 'investigator1',
        email: 'investigator@evidence.gov',
        password: 'invest123',
        role: 'investigator'
      },
      {
        username: 'viewer1',
        email: 'viewer@evidence.gov',
        password: 'viewer123',
        role: 'viewer'
      }
    ];

    for (const userData of users) {
      const user = await User.create(userData);
      console.log(`✅ Created user: ${user.username} (${user.role})`);
    }

    console.log('\n🎉 Seed complete! Default credentials:');
    console.log('  Admin:        admin / admin123');
    console.log('  Investigator: investigator1 / invest123');
    console.log('  Viewer:       viewer1 / viewer123');

    await mongoose.disconnect();
  } catch (error) {
    console.error('❌ Seed failed:', error.message);
    process.exit(1);
  }
}

seed();
