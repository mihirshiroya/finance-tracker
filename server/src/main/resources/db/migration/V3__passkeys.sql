-- Spring Security 7.2.1 JdbcPublicKeyCredentialUserEntityRepository and JdbcUserCredentialRepository
create table user_entities (
  id text primary key,
  name varchar(254) not null unique references app_user(email) on delete cascade,
  display_name text
);
create table user_credentials (
  credential_id text primary key,
  user_entity_user_id text not null references user_entities(id) on delete cascade,
  public_key bytea not null,
  signature_count bigint,
  uv_initialized boolean,
  backup_eligible boolean not null,
  authenticator_transports text,
  public_key_credential_type text,
  backup_state boolean not null,
  attestation_object bytea,
  attestation_client_data_json bytea,
  created timestamptz,
  last_used timestamptz,
  label text not null check (length(trim(label)) between 1 and 100)
);
create index credential_owner on user_credentials(user_entity_user_id);
