CREATE TABLE presence(uid TEXT PRIMARY KEY REFERENCES users(id), last_seen BIGINT NOT NULL);
CREATE TABLE typing_status(uid TEXT NOT NULL REFERENCES users(id), room TEXT NOT NULL REFERENCES rooms(id), expires BIGINT NOT NULL, PRIMARY KEY(uid,room));
