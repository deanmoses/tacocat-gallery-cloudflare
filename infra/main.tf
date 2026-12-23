locals {
  account_id = "ed3ca575118099486baeb129959697c8"
  # Each environment's data, named from its prefix, which is the environment's own name: resource names are per
  # account, and the account is the gallery's, so the environment is all a name has to say.
  environments = {
    production = { prefix = "production", site_origin = "https://pix.tacocat.com" }
    staging    = { prefix = "staging", site_origin = "https://staging-pix.tacocat.com" }
  }
}

# Cloudflare lets every bot it has verified through unless told otherwise, and its AI policies turn away only the AI
# ones. A crawler reading the whole gallery has every image it asks for that nobody has yet made and billed, so the rule
# blocks all of them, whatever Cloudflare files them under, but two categories: monitoring, which the uptime checks are
# in, and search engines, which have to read a page to see its noindex.
#
# A page in an archive is on the public web whatever its noindex says, so the user agents catch the Internet Archive's
# own crawlers when a request is not verified as theirs.
#
# The rule names the gallery's hostnames because a zone's rules apply to every hostname proxied in it, and whether to
# keep bots off the rest of tacocat.com is not the gallery's to decide.
#
# AI Crawl Control's per-crawler switches write their rule into this same ruleset, so one set in the dashboard shows
# up here as a change to revert: block a crawler by adding it to the expression.
locals {
  bot_block_hosts = {
    tacocat = { zone_id = cloudflare_zone.tacocat.id, hosts = ["pix.tacocat.com", "staging-pix.tacocat.com", "album.tacocat.com", "staging-album.tacocat.com"] }
  }
  allowed_bot_categories = ["Monitoring & Analytics", "Search Engine Crawler"]
}

resource "cloudflare_ruleset" "block_bots" {
  for_each = local.bot_block_hosts
  zone_id  = each.value.zone_id
  name     = "default"
  kind     = "zone"
  phase    = "http_request_firewall_custom"
  rules = [{
    description = "Block bots"
    action      = "block"
    expression  = "(http.host in {${join(" ", formatlist("\"%s\"", each.value.hosts))}}) and ((cf.client.bot and not cf.verified_bot_category in {${join(" ", formatlist("\"%s\"", local.allowed_bot_categories))}}) or (lower(http.user_agent) contains \"archive.org_bot\") or (lower(http.user_agent) contains \"ia_archiver\"))"
  }]
}

moved {
  from = cloudflare_ruleset.block_archivers
  to   = cloudflare_ruleset.block_bots
}

module "environment" {
  source      = "./environment"
  for_each    = local.environments
  account_id  = local.account_id
  prefix      = each.value.prefix
  site_origin = each.value.site_origin
}

# What api/wrangler.jsonc needs from here.
output "d1_database_ids" {
  value = { for name, environment in module.environment : name => environment.d1_database_id }
}

# What the nightly backup workflow reads the originals with: production's bucket, and nothing it could write.
data "cloudflare_account_api_token_permission_groups_list" "bucket_item_read" {
  account_id = local.account_id
  name       = "Workers R2 Storage Bucket Item Read"
}

resource "cloudflare_account_token" "backup" {
  account_id = local.account_id
  name       = "backup"
  policies = [{
    effect            = "allow"
    permission_groups = [{ id = data.cloudflare_account_api_token_permission_groups_list.bucket_item_read.result[0].id }]
    resources = jsonencode({
      "com.cloudflare.edge.r2.bucket.${local.account_id}_default_${module.environment["production"].originals_bucket}" = "*"
    })
  }]
}

# What the nightly backup workflow exports the database with: D1 and nothing else, in place of the deploy token.
# Write rather than Read, since the export endpoint refuses a read-only token.
data "cloudflare_account_api_token_permission_groups_list" "d1_edit" {
  account_id = local.account_id
  name       = "D1 Write"
}

resource "cloudflare_account_token" "d1_export" {
  account_id = local.account_id
  name       = "d1-export"
  policies = [{
    effect            = "allow"
    permission_groups = [{ id = data.cloudflare_account_api_token_permission_groups_list.d1_edit.result[0].id }]
    resources         = jsonencode({ "com.cloudflare.api.account.${local.account_id}" = "*" })
  }]
}

output "d1_export_token" {
  value     = cloudflare_account_token.d1_export.value
  sensitive = true
}

# Each token as S3 credentials, for scripts/secrets.sh to put where they are used.
output "r2_credentials" {
  value = merge(
    { for name, environment in module.environment : name => environment.signing_credentials },
    {
      backup = {
        access_key_id     = cloudflare_account_token.backup.id
        secret_access_key = sha256(cloudflare_account_token.backup.value)
      }
    },
  )
  sensitive = true
}
