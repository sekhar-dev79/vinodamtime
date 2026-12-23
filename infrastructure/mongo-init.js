// Initializes single-node MongoDB replica set 'rs0' for local ACID transactions
try {
  rs.status();
} catch (err) {
  rs.initiate({
    _id: 'rs0',
    members: [{ _id: 0, host: '127.0.0.1:27017' }],
  });
}
