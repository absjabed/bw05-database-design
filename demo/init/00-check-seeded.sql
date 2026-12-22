/* ------------------------------------------------------------------
   Used by init/seed.sh. Prints one line that says whether BW05Demo
   is already seeded:

     BW05_STATE=NONE     no database yet
     BW05_STATE=WAIT     database exists but is not online yet (still starting up)
     BW05_STATE=BROKEN   database exists but cannot be opened (damaged, for example
                         when Docker stopped in the middle of seeding)
     BW05_STATE=PARTIAL  database exists, marker row missing (seed was interrupted)
     BW05_STATE=DONE     marker row found: fully seeded
   ------------------------------------------------------------------ */
SET NOCOUNT ON;

DECLARE @state varchar(10) = 'NONE';
DECLARE @markerRows int = 0;
DECLARE @status varchar(30);

IF DB_ID(N'BW05Demo') IS NOT NULL
BEGIN
    SET @status = ISNULL(CONVERT(varchar(30), DATABASEPROPERTYEX(N'BW05Demo', 'Status')), '');

    IF @status IN ('SUSPECT', 'RECOVERY_PENDING', 'EMERGENCY', 'OFFLINE')
        SET @state = 'BROKEN';
    ELSE IF @status <> 'ONLINE'
        SET @state = 'WAIT';
    ELSE
    BEGIN
        SET @state = 'PARTIAL';

        IF OBJECT_ID(N'BW05Demo.dbo.SeedInfo', N'U') IS NOT NULL
        BEGIN
            -- Dynamic SQL, so this file also compiles when the table does not exist yet.
            EXEC sys.sp_executesql
                N'SELECT @n = COUNT(*) FROM BW05Demo.dbo.SeedInfo WHERE SeedKey = ''SeedComplete'';',
                N'@n int OUTPUT',
                @n = @markerRows OUTPUT;

            IF @markerRows > 0 SET @state = 'DONE';
        END
    END
END

SELECT 'BW05_STATE=' + @state;
