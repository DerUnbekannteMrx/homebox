// Package migrations
package migrations

import (
	"database/sql"
	"embed"
	"fmt"

	"github.com/pressly/goose/v3"
	"github.com/rs/zerolog/log"
	"github.com/sysadminsmedia/homebox/backend/internal/sys/config"
)

//go:embed all:postgres
var postgresFiles embed.FS

//go:embed all:sqlite3
var sqliteFiles embed.FS

// Migrations returns the embedded file system containing the SQL migration files
// for the specified SQL dialect. It uses the "embed" package to include the
// migration files in the binary at build time. The function takes a string
// parameter "dialect" which specifies the SQL dialect to use. It returns an
// embedded file system containing the migration files for the specified dialect.
func Migrations(dialect string) (embed.FS, error) {
	switch dialect {
	case config.DriverPostgres:
		return postgresFiles, nil
	case config.DriverSqlite3:
		return sqliteFiles, nil
	default:
		log.Error().Str("dialect", dialect).Msg("unknown sql dialect")
		return embed.FS{}, fmt.Errorf("unknown sql dialect: %s", dialect)
	}
	// This should never get hit, but just in case
}

// Up applies every pending migration for the driver ("sqlite3" or "postgres").
//
// Missing migrations are applied too: a migration may be merged with a version
// older than one a release already shipped (e.g. 20260513000000 landing after
// 20260821000000 was released). Plain goose.Up refuses such databases with
// "found N missing migrations"; every migration here is self-contained, so
// applying the skipped one out of order is safe.
func Up(db *sql.DB, driver string) error {
	fsys, err := Migrations(driver)
	if err != nil {
		return err
	}
	goose.SetBaseFS(fsys)
	if err := goose.SetDialect(driver); err != nil {
		return fmt.Errorf("unsupported database driver %s: %w", driver, err)
	}
	return goose.Up(db, driver, goose.WithAllowMissing())
}
