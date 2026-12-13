# SPDX-License-Identifier: AGPL-3.0

import pytest

from vibeking.pyagfs import get_binding_client


@pytest.fixture(scope="session")
def ragfs_client_type():
    client_type, _ = get_binding_client()
    return client_type
