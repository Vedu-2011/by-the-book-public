# By the Book: starter script for R. Base R only, no packages. The Python version is notebooks/starter.ipynb;
# both print the same tables.   Run:  Rscript starter.R
#
# A finding is a sentence in a school handbook that APPEARS to conflict with a state law. An AI reader found it and
# code checked it. It is not a legal finding, and it does not show what a school did to any student.
# Accuracy (laws.csv): Minnesota passed its hidden test on Dec 23 (12 of 12 · 10 of 10); Oklahoma has not (both keys
# agreed with all its clear calls, 7 of 7 and 6 of 6, but that is fewer than the 10 the bar needs); and California's defiance-suspension law has not
# passed (only 8 clear calls in its test, the bar is 10, though all 8 were right).
# Codebook: https://getbythebook.vercel.app/data/codebook

SITE <- "https://getbythebook.vercel.app/data/"
options(width = 200)

# Inside the project's repo the files are read from disk. Anywhere else they are downloaded from the site.
in_repo <- file.exists("public-data/research/handbooks.csv")
where <- function(site_path, repo_path) {
  if (in_repo) file.path("public-data", repo_path) else paste0(SITE, site_path)
}
# Everything is read as text: school and district ids start with zeros that must not be lost.
read_table <- function(site_path, repo_path) {
  read.csv(where(site_path, repo_path), colClasses = "character", na.strings = character(0), encoding = "UTF-8")
}
with_commas <- function(n) format(n, big.mark = ",")
show <- function(table) print(table, row.names = FALSE)

handbooks <- read_table("files/handbooks.csv", "research/handbooks.csv")
findings <- read_table("files/findings.csv", "research/findings.csv")
districts <- read_table("district-demographics.csv", "derived/district-demographics.csv")

version <- handbooks$dataset_version[1]
if (!startsWith(version, "1.2.")) {
  cat("Note: this script was written for dataset version 1.2.x, so your numbers may differ from the site's.\n")
}
cat("Dataset version:", version, "\n")

# 1. Handbooks and findings by state ---------------------------------------------------------------------------------
# handbooks.csv has one row per school and handbook file, so count distinct handbook_id values, not rows.
# findings.csv has one row per finding per school: a district handbook's finding repeats for each school it covers.
STATES <- c("CA", "IL", "MN", "OK")
cat("handbooks.csv: ", with_commas(nrow(handbooks)), " rows, ",
    with_commas(length(unique(handbooks$handbook_id))), " different handbook files\n\n", sep = "")

by_state <- data.frame(
  state = STATES,
  files = sapply(STATES, function(s) length(unique(handbooks$handbook_id[handbooks$state == s]))),
  clear = sapply(STATES, function(s) sum(findings$state == s & findings$decision == "clear")),
  possible = sapply(STATES, function(s) sum(findings$state == s & findings$decision == "possible"))
)
show(rbind(by_state, data.frame(state = "All", t(colSums(by_state[-1])))))

# 2. The website's headline counts -----------------------------------------------------------------------------------
# The home page counts the newest edition of each title, with language copies counted once. That grouping uses titles
# and ownership links that are not in the CSVs, so these two counts are READ from the site's index files, not recomputed.
# Expect small differences from section 1: files include older editions, and handbooks.csv lists only files attached to
# a school, so a state's file count can be higher or lower than its headline.
INDEX_FILES <- list(
  CA = c("index.json", "live/index.json"),
  IL = c("il-index.json", "live/states/il/index.json"),
  MN = c("mn-index.json", "live/states/mn/index.json"),
  OK = c("ok-index.json", "live/states/ok/index.json")
)
read_count <- function(paths, name) {
  text <- paste(readLines(where(paths[1], paths[2]), warn = FALSE), collapse = " ")
  as.integer(sub(paste0('.*"', name, '"\\s*:\\s*([0-9]+).*'), "\\1", text))
}
headline <- data.frame(
  state = names(INDEX_FILES),
  handbooks_read = sapply(INDEX_FILES, read_count, "handbooksRead"),
  with_clear_finding = sapply(INDEX_FILES, read_count, "handbooksWithConflict")
)
cat("\n")
show(rbind(headline, data.frame(state = "All", t(colSums(headline[-1])))))

# 3. Example: findings by district locale ----------------------------------------------------------------------------
# What share of districts has at least one handbook with a clear finding? One row is one district; low and high are a
# 95% Wilson interval. This describes the districts whose handbooks were found and read. It is not a random sample and
# it shows no cause. The pooled table mixes different state laws; the table by state is the safer one. The engine also
# misses some conflicts, so a district with no finding is not proven clear.
# Of the 815 districts, 32 (15 of them in Oklahoma) have only handbooks that no law here was checked against. They are
# counted as having no clear finding, the same way as in the project's published table, so the shares are slightly low.
percent <- function(x) sprintf("%.1f%%", 100 * x)
share_table <- function(data, by) {
  out <- aggregate(list(districts = data$has_clear, with_clear = data$has_clear), data[by], function(x) c(length(x), sum(x)))
  n <- out$districts[, 1]
  k <- out$with_clear[, 2]
  z <- 1.96
  centre <- (k / n + z^2 / (2 * n)) / (1 + z^2 / n)
  half <- z * sqrt((k / n) * (1 - k / n) / n + z^2 / (4 * n^2)) / (1 + z^2 / n)
  data.frame(out[by], districts = n, with_clear = k, share = percent(k / n),
             low = percent(pmax(0, centre - half)), high = percent(pmin(1, centre + half)))
}

read <- districts[districts$in_handbook_dataset == "true", ]
read$has_clear <- as.integer(read$handbooks_with_clear_finding) > 0
read$locale <- factor(read$locale_group, levels = c("city", "suburb", "town", "rural"))

cat("\n", with_commas(nrow(read)), " districts with at least one handbook in the dataset\n\n", sep = "")
show(share_table(read, "locale"))
cat("\n")
by_state_locale <- share_table(read, c("state", "locale"))
show(by_state_locale[order(by_state_locale$state, by_state_locale$locale), ])
