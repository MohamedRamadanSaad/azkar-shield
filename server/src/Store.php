<?php
declare(strict_types=1);

/** The database: every value goes in as a parameter, never into the text of the question. */
final class Store
{
    public readonly PDO $pdo;

    public function __construct(string $dsn, string $user = '', string $password = '')
    {
        $this->pdo = new PDO($dsn, $user, $password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }

    private function ask(string $sql, array $args): PDOStatement
    {
        $q = $this->pdo->prepare($sql);
        $q->execute($args);
        return $q;
    }

    public function all(string $sql, array $args = []): array
    {
        return $this->ask($sql, $args)->fetchAll();
    }

    public function row(string $sql, array $args = []): ?array
    {
        return $this->ask($sql, $args)->fetch() ?: null;
    }

    public function value(string $sql, array $args = []): mixed
    {
        return $this->ask($sql, $args)->fetchColumn();
    }

    /** How many rows it changed. */
    public function run(string $sql, array $args = []): int
    {
        return $this->ask($sql, $args)->rowCount();
    }

    /** All of it or none of it. */
    public function together(callable $do): void
    {
        $this->pdo->beginTransaction();
        try {
            $do();
            $this->pdo->commit();
        } catch (Throwable $e) {
            $this->pdo->rollBack();
            throw $e;
        }
    }

    public function build(string $schema): void
    {
        foreach (array_filter(array_map('trim', explode(';', (string) preg_replace('/^--.*$/m', '', $schema)))) as $sql) {
            try {
                $this->pdo->exec($sql);
            } catch (PDOException $e) {
                // Run again on a built database, an index is already there.
                if (!str_starts_with($sql, 'CREATE INDEX')) {
                    throw $e;
                }
            }
        }
    }
}
