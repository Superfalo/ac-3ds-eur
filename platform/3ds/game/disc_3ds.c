#include "pc_platform.h"

#include <dirent.h>
#include <stdio.h>
#include <string.h>
#include <strings.h>

#include "pc_disc.h"

#include "disc_3ds.h"
#include "disc_check.h"
#include "status_3ds.h"

#define MESSAGE_MAX 400

static char s_name[320];

struct dirent* ac3ds_disc_readdir(DIR* dir)
{
    struct dirent* entry;
    while ((entry = readdir(dir)) != NULL && entry->d_name[0] == '.') {
        /* hidden files, ".", "..", and the "._" files macOS writes beside copies */
    }
    return entry;
}

static bool find_image(char* out, size_t size)
{
    static const char* const dirs[] = { ".", "orig", "rom" };
    for (size_t d = 0; d < sizeof(dirs) / sizeof(dirs[0]); d++) {
        DIR* dir = opendir(dirs[d]);
        if (dir == NULL) {
            continue;
        }
        struct dirent* entry;
        while ((entry = ac3ds_disc_readdir(dir)) != NULL) {
            if (disc_check_name(entry->d_name)) {
                int n = snprintf(out, size, "%s%s%.255s", d == 0 ? "" : dirs[d], d == 0 ? "" : "/", entry->d_name);
                closedir(dir);
                return n > 0 && (size_t)n < size;
            }
        }
        closedir(dir);
    }
    return false;
}

static bool check_id(const unsigned char header[8])
{
    char message[MESSAGE_MAX];
    char id[DISC_ID_TEXT];
    disc_check_id_text(header, id);
    switch (disc_check_id(header)) {
    case DISC_ID_OK:
        return true;
    case DISC_ID_OTHER_REGION: {
        snprintf(message, sizeof(message),
                 "Disco incompatible: %.120s.\n\nUsa Preparar.cjs con ambos discos y deja solo el game.iso generado en SD:/3ds/ac3ds/.",
                 s_name);
        break;
    }
    case DISC_ID_OTHER_REVISION:
        snprintf(message, sizeof(message),
                 "%.120s (rev. %d) incompatible.\n\nUsa el disco USA GAFE01 rev. 0 y el europeo con Preparar.cjs.",
                 s_name, header[7]);
        break;
    default:
        snprintf(message, sizeof(message),
                 "%.120s no es Animal Crossing (ID %s).\n\nDeja solo el game.iso generado por Preparar.cjs en SD:/3ds/ac3ds/.",
                 s_name, id);
        break;
    }
    status3ds_fatal(message);
    return false;
}

/* A truncated copy has pc_disc.c read garbage for minutes; a .ciso's blocks aren't where the header says. */
static bool whole(void)
{
    size_t n = strlen(s_name);
    if (n >= 5 && strcasecmp(s_name + n - 5, ".ciso") == 0) {
        return true;
    }
    unsigned char header[DISC_HEADER_BYTES];
    FILE* f = fopen(s_name, "rb");
    bool read = f != NULL && fread(header, 1, sizeof(header), f) == sizeof(header) && fseek(f, 0, SEEK_END) == 0;
    long size = read ? ftell(f) : -1;
    if (f != NULL) {
        fclose(f);
    }
    return size >= 0 && disc_check_complete(header, (uint64_t)size);
}

bool disc3ds_open(void)
{
    char message[MESSAGE_MAX];
    if (!find_image(s_name, sizeof(s_name))) {
        status3ds_fatal("Falta game.iso.\n\nUsa Preparar.cjs con tus discos USA y europeo. Copia el game.iso generado a SD:/3ds/ac3ds/ y deja solo esa imagen en la carpeta.");
        return false;
    }
    if (!whole()) {
        snprintf(message, sizeof(message),
                 "Copia incompleta de %.120s.\n\nVuelve a copiar el game.iso generado por Preparar.cjs a SD:/3ds/ac3ds/.",
                 s_name);
        status3ds_fatal(message);
        return false;
    }
    unsigned char header[8];
    if (!pc_disc_init() || !pc_disc_read(0, header, sizeof(header))) {
        snprintf(message, sizeof(message),
                 "No se puede leer %.120s.\n\nCopia de nuevo el game.iso generado por Preparar.cjs a SD:/3ds/ac3ds/.",
                 s_name);
        status3ds_fatal(message);
        return false;
    }
    fprintf(stderr, "[boot] disc image %s\n", s_name);
    return check_id(header);
}

const char* disc3ds_name(void)
{
    return s_name;
}
