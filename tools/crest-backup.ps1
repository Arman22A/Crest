#requires -Version 7.4
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('Preflight','Backup','Verify','RestoreTest')][string]$Mode,
  [string]$PgBin = 'C:\Program Files\PostgreSQL\17\bin',
  [string]$ServerName,
  [ValidateSet('Direct','SessionPooler')][string]$Connection = 'SessionPooler',
  [string]$CaFile,
  [string]$Folder,
  [ValidateRange(1,65535)][int]$TestPort = 55432
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $false
$project = 'bclhwefsswxtqtwzppik'
foreach ($variable in @('PGPASSWORD','PGHOSTADDR','PGSERVICE','PGOPTIONS')) {
  if ([Environment]::GetEnvironmentVariable($variable)) { throw "Open a fresh terminal without $variable." }
}
function Pg([string]$Name) {
  $path = Join-Path $PgBin "$Name.exe"
  if (!(Test-Path -LiteralPath $path -PathType Leaf)) { throw "Install PostgreSQL 17 client tools: missing $Name.exe." }
  $path
}
function Check-Exit([int]$Code, [string]$Message) {
  if ($Code -ne 0) { throw $Message }
}
if ($Mode -in 'Preflight','Backup') {
  if (!$CaFile -or !(Test-Path -LiteralPath $CaFile -PathType Leaf)) { throw 'Supply a trusted CA file for the selected hostname.' }
  if ($Connection -eq 'Direct') {
    if (!$ServerName) { $ServerName = "db.$project.supabase.co" }
    if ($ServerName -ne "db.$project.supabase.co") { throw 'The direct host must match Proggressor.' }
    $user = 'postgres'
  } else {
    if ($ServerName -notmatch '^aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com$') { throw 'Copy the Session pooler hostname from Proggressor > Connect.' }
    $user = "postgres.$project"
  }
  # Password prompts are handled by libpq; no credentials appear in arguments or logs.
  $ca = (Resolve-Path -LiteralPath $CaFile).Path.Replace('\','/').Replace("'","\'")
  $src = "host=$ServerName port=5432 dbname=postgres user=$user sslmode=verify-full sslrootcert='$ca' connect_timeout=10"
  if ($Mode -eq 'Preflight') {
    & (Pg psql) --dbname=$src -X -W -v ON_ERROR_STOP=1 -Atc "select current_setting('server_version_num'), to_regclass('public.progress_sync') is not null, to_regclass('auth.users') is not null;"
    Check-Exit $LASTEXITCODE 'Connection failed. Do not retry until host, session mode, CA or credential is checked.'
    return
  }
}
if (!$Folder -or !(Test-Path -LiteralPath $Folder -PathType Container)) { throw 'Choose an existing private folder on an encrypted local volume.' }
$dir = (Resolve-Path -LiteralPath $Folder).Path
if ($dir -notmatch '^[A-Za-z]:\\') { throw 'Use a local Windows drive, not a network share.' }
for ($parent = Get-Item -LiteralPath $dir; $parent; $parent = $parent.Parent) {
  if ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'The folder must not traverse a symbolic link or junction.' }
}
$repo = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$roots = @($repo, $env:OneDrive, $env:OneDriveConsumer, $env:OneDriveCommercial) | Where-Object { $_ }
foreach ($root in $roots) {
  if ($dir.TrimEnd('\') -eq $root.TrimEnd('\') -or $dir.StartsWith($root.TrimEnd('\')+'\', 'OrdinalIgnoreCase')) {
    throw 'The backup must be outside the repository and OneDrive.'
  }
}
$dump = Join-Path $dir 'crest.dump'
$partial = Join-Path $dir 'crest.partial'
$roles = Join-Path $dir 'roles.sql'
$catalog = Join-Path $dir 'contents.txt'
$receipt = Join-Path $dir 'sha256.json'
if ($Mode -eq 'Backup') {
  foreach ($output in @($dump,$partial,$roles,$catalog,$receipt)) {
    if (Test-Path -LiteralPath $output) { throw 'Use a new empty backup folder. Existing files are never overwritten.' }
  }
  & (Pg pg_dump) --dbname=$src -W --format=custom --lock-wait-timeout=10000 --file=$partial
  Check-Exit $LASTEXITCODE 'Dump failed: the partial file is not a backup. Keep it private.'
  & (Pg pg_restore) --list --file=$catalog $partial
  Check-Exit $LASTEXITCODE 'Dump catalog is unreadable.'
  # Cloud-managed roles are for review, not for unfiltered replay on the test database.
  & (Pg pg_dumpall) --database=$src -W --roles-only --no-role-passwords --file=$roles
  Check-Exit $LASTEXITCODE 'Role inventory failed. Do not treat this partial backup as complete.'
  Move-Item -LiteralPath $partial -Destination $dump
  [ordered]@{
    'crest.dump' = (Get-FileHash -LiteralPath $dump -Algorithm SHA256).Hash
    'roles.sql' = (Get-FileHash -LiteralPath $roles -Algorithm SHA256).Hash
  } | ConvertTo-Json | Set-Content -LiteralPath $receipt -Encoding utf8
}
$hashes = Get-Content -Raw -LiteralPath $receipt | ConvertFrom-Json
foreach ($file in @($dump,$roles)) {
  $name = Split-Path -Leaf $file
  $expected = $hashes.$name
  if (!$expected -or (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash -ne $expected) {
    throw "Hash mismatch: $name."
  }
}
$listing = & (Pg pg_restore) --list $dump
Check-Exit $LASTEXITCODE 'Dump catalog is unreadable.'
foreach ($object in @('public progress_sync','public push_subscriptions','public crest_server_secrets',
    'private crest_app_owners','private progress_sync_backup_20260714','private progress_sync_backup_auth_v29',
    'private progress_sync_backup_security_20260826','private push_subscriptions_backup_auth_v29',
    'private push_subscriptions_backup_security_20260826','auth users','auth identities','auth sessions',
    'auth refresh_tokens','auth mfa_factors','auth webauthn_credentials','supabase_migrations schema_migrations',
    'vault secrets','cron job','storage objects')) {
  if (!(($listing -join "`n") -match ("(?m)^.*TABLE DATA " + [regex]::Escape($object) + " "))) {
    throw "Incomplete archive: missing $object."
  }
}
if ($Mode -ne 'RestoreTest') {
  Write-Output 'Archive hashes and required catalog entries verified. A restore drill is still required.'
  return
}
# The target must be an offline scratch instance with matching extensions and reviewed roles.
$target = "host=127.0.0.1 port=$TestPort dbname=crest_restore_test user=postgres sslmode=disable"
$guard = "select (inet_server_addr()='127.0.0.1'::inet and current_database()='crest_restore_test' and not exists(select 1 from pg_tables where schemaname in ('public','private','auth','supabase_migrations')) and current_setting('cron.launch_active_jobs',true) is not distinct from 'off')::int;"
$allowed = & (Pg psql) --dbname=$target -X -W -v ON_ERROR_STOP=1 -Atc $guard
Check-Exit $LASTEXITCODE 'Local restore target could not be verified.'
if ($allowed -ne '1') { throw 'Restore blocked: require a fresh local crest_restore_test DB and cron.launch_active_jobs=off.' }
$log = Join-Path $dir ('restore-' + [guid]::NewGuid().ToString('N') + '.log')
& (Pg pg_restore) -W --dbname=$target --exit-on-error --single-transaction $dump 2> $log
Check-Exit $LASTEXITCODE 'Restore failed. Inspect the protected local log; do not share it.'
Write-Output 'Transactional restore completed. Verify data, access policies and synthetic sign-in before accepting the backup.'
