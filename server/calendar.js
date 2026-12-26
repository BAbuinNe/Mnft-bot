export const calendarModels = [
    ['Portal', 'portal.webp', 9],
    ['Balloon', 'balloon.webp', 9],
    ['Flower', 'flower.webp', 9],
    ['Infinity', 'infinity.webp', 9],
    ['Cinema', 'cinema.webp', 9],
    ['Light', 'light.webp', 9],
    ['Mechanism', 'mechanism.webp', 9],
    ['Matrix', 'matrix.webp', 0.5],
    ['Doomsday', 'doomsday.webp', 1],
    ['Game', 'game.webp', 9],
    ['Roulette', 'roulette.webp', 9],
    ['Mechanism II', 'gears.webp', 1],
    ['Space', 'space.webp', 0.5],
    ['Time', 'time.webp', 8],
    ['Prison', 'prison.webp', 8]
];

export async function seedCalendars(db) {
    const collection = await db.get("SELECT id, updateble FROM m_nft_collections WHERE lower(trim(name)) IN ('march calendar','march') LIMIT 1");
    if (!collection) return;
    const existing = await db.all('SELECT name,file_name,rarity FROM models WHERE collection_id = ?', [collection.id]);
    const missing = calendarModels.filter(([name]) => !existing.some(row => row.name === name));
    if (missing.length) {
        const tuples = missing.map(() => '(?,?,?)').join(',');
        await db.run(`WITH catalog(name,file_name,rarity) AS (VALUES ${tuples})
            INSERT INTO models (name,file_name,rarity,collection_id)
            SELECT name,file_name,rarity,? FROM catalog
            WHERE NOT EXISTS (SELECT 1 FROM models m WHERE m.collection_id=? AND m.name=catalog.name)`,
            [...missing.flat(),collection.id,collection.id]);
    }
    if (!collection.updateble) await db.run('UPDATE m_nft_collections SET updateble=1 WHERE id=?',[collection.id]);
}
