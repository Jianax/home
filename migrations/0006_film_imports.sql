-- A signed-off import is an operator receipt, not a simulated web session.
-- No public or dashboard route inserts into this ledger.
CREATE TABLE IF NOT EXISTS film_imports(
 receipt TEXT PRIMARY KEY,
 module TEXT NOT NULL UNIQUE,
 descriptor TEXT NOT NULL CHECK(json_valid(descriptor)),
 assets TEXT NOT NULL CHECK(json_valid(assets) AND json_array_length(assets)=3),
 verified INTEGER NOT NULL, registered INTEGER NOT NULL,
 CHECK(json_extract(descriptor,'$.receipt') IS receipt),
 CHECK(json_extract(descriptor,'$.scope') IS 'public'),
 CHECK(json_extract(descriptor,'$.mode') IN ('standard','historical','preview'))
) STRICT;
-- next
-- One INSERT is one atomic publication: three asset records, the first version and a non-user audit event.
CREATE TRIGGER IF NOT EXISTS film_import_register AFTER INSERT ON film_imports
BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM content_versions WHERE key='film:'||NEW.module)
    OR (SELECT count(DISTINCT json_extract(a.value,'$.kind')) FROM json_each(NEW.assets) a WHERE
        json_extract(a.value,'$.kind') IN ('video','poster','captions')
        AND json_extract(a.value,'$.id')=json_extract(NEW.descriptor,'$.'||json_extract(a.value,'$.kind'))
        AND json_extract(a.value,'$.object_key')='editorial/'||NEW.module||'/'||json_extract(a.value,'$.id')
        AND json_extract(a.value,'$.bytes')>0
        AND length(json_extract(a.value,'$.sha256'))=64)<>3
   THEN RAISE(ABORT,'Conflicting or incomplete film import') END;
 INSERT INTO media_assets(id,module,kind,object_key,mime,bytes,visibility,actor,at)
  SELECT json_extract(value,'$.id'),NEW.module,json_extract(value,'$.kind'),json_extract(value,'$.object_key'),
   json_extract(value,'$.mime'),json_extract(value,'$.bytes'),'public','release:operator-import',NEW.registered
  FROM json_each(NEW.assets);
 INSERT INTO content_versions(key,revision,value,actor,at,draft,restore)
  VALUES('film:'||NEW.module,1,NEW.descriptor,'release:operator-import',NEW.registered,'import:'||NEW.receipt,NULL);
 INSERT INTO activity(at,actor,subject,module,action,result,ref)
  VALUES(NEW.registered,NULL,NULL,NEW.module,'film-import','ok',NEW.receipt);
END;
-- next
INSERT OR IGNORE INTO schema_mark(version) VALUES(6);
