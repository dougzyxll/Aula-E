CREATE TABLE recording_requests(meeting TEXT PRIMARY KEY REFERENCES meetings(id), owner TEXT NOT NULL REFERENCES users(id), phase TEXT NOT NULL, opened TEXT NOT NULL);
CREATE TABLE recording_consents(meeting TEXT NOT NULL REFERENCES meetings(id), uid TEXT NOT NULL REFERENCES users(id), accepted INTEGER NOT NULL, stamp TEXT NOT NULL, PRIMARY KEY(meeting,uid));
CREATE TABLE access_locks(uid TEXT PRIMARY KEY REFERENCES users(id), stamp TEXT NOT NULL);
CREATE TABLE app_meta(name TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE INDEX attempts_task ON attempts(task,finished);
CREATE INDEX messages_member ON members(uid,room);
CREATE INDEX files_subject_kind ON files(subject,kind);
CREATE INDEX lessons_module ON lessons(module,position);
CREATE INDEX marks_subject_day ON attendance(subject,day);
