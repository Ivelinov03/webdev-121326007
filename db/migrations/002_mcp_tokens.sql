CREATE TABLE mcp_tokens (
  token_hash TEXT PRIMARY KEY,
  session_id VARCHAR NOT NULL REFERENCES session(sid) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX mcp_tokens_session_idx ON mcp_tokens(session_id);
